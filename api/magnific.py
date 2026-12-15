"""Ponte entre o Creative Studio (aba do sistema) e a API do Magnific.

A chave fica só aqui, na variável de ambiente MAGNIFIC_API_KEY da Vercel. O navegador nunca a recebe.
Quem pode usar: quem está logado no sistema. O navegador manda o crachá do login (Firebase) e esta
função confere a assinatura do Google antes de qualquer coisa.

GET /api/magnific?acao=status
GET /api/magnific?acao=buscar&tipo=icone|vetor|foto&termo=...&pagina=1&estilo=...
GET /api/magnific?acao=baixar&tipo=...&id=...
"""
import base64
import hashlib
import io
import json
import os
import re
import time
import urllib.error
import urllib.request
import zipfile
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, quote, urlencode, urlsplit

API = 'https://api.magnific.com'
HOSTS = ('.magnific.com', '.freepik.com', '.flaticon.com')  # de onde os arquivos podem vir
LIMITE_RESPOSTA = 4_300_000   # a Vercel recusa respostas acima de 4,5 MB
LIMITE_ARQUIVO = 80_000_000   # ZIP de vetor, só em memória
PROJETO = os.environ.get('FIREBASE_PROJECT_ID', '').strip() or 'sistema-de-marketing'   # o mesmo do index.html
CHAVES_GOOGLE = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
ESTILOS = {'outline', 'fill', 'lineal-color', 'hand-drawn'}
TIPOS = {'icone', 'vetor', 'foto'}


class Erro(Exception):
    def __init__(self, status, mensagem):
        super().__init__(mensagem)
        self.status, self.mensagem = status, mensagem


def chave():
    return os.environ.get('MAGNIFIC_API_KEY', '').strip()


# ---------- Acesso: só quem está logado no sistema ----------
_google = {'ate': 0, 'chaves': {}}


def chaves_google(nova=False):
    if nova or time.time() > _google['ate']:
        try:
            with urllib.request.urlopen(urllib.request.Request(CHAVES_GOOGLE, headers={'User-Agent': 'CreativeStudio/1'}), timeout=10) as r:
                _google['chaves'] = {k['kid']: k for k in json.loads(r.read(200_000))['keys']}
                _google['ate'] = time.time() + 3600
        except (OSError, ValueError, KeyError):
            if not _google['chaves']:
                raise Erro(502, 'Não deu para conferir o seu login agora. Tente de novo em instantes.') from None
    return _google['chaves']


def b64(t):
    return base64.urlsafe_b64decode(t + '=' * (-len(t) % 4))


def logado(cabecalho):
    """Confere o crachá do Firebase: assinatura RS256 do Google, projeto e validade."""
    m = re.fullmatch(r'Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)', (cabecalho or '').strip(), re.A)
    if not m or len(cabecalho) > 6000:
        return False
    try:
        topo, dados, assinado = json.loads(b64(m[1])), json.loads(b64(m[2])), b64(m[3])
        if topo.get('alg') != 'RS256':
            return False
        agora = time.time()
        if not (dados['aud'] == PROJETO and dados['iss'] == f'https://securetoken.google.com/{PROJETO}' and dados.get('sub')
                and dados['exp'] > agora and dados['iat'] < agora + 300):
            return False
        k = chaves_google().get(topo.get('kid'))
        if not k and _google['ate'] < agora + 3540:   # chave nova do Google: busca de novo, no máximo uma vez por minuto
            k = chaves_google(True).get(topo.get('kid'))
        if not k:
            return False
        n, e = int.from_bytes(b64(k['n']), 'big'), int.from_bytes(b64(k['e']), 'big')
        tam = (n.bit_length() + 7) // 8
        if len(assinado) != tam:
            return False
        resumo = bytes.fromhex('3031300d060960864801650304020105000420') + hashlib.sha256(f'{m[1]}.{m[2]}'.encode()).digest()
        esperado = b'\x00\x01' + b'\xff' * (tam - len(resumo) - 3) + b'\x00' + resumo
        return pow(int.from_bytes(assinado, 'big'), e, n).to_bytes(tam, 'big') == esperado
    except (ValueError, KeyError, TypeError, AttributeError):
        return False


# ---------- Magnific ----------
MENSAGENS = {
    400: 'O Magnific não aceitou esta busca. Tente outra palavra.',
    401: 'O Magnific recusou a chave. Confira MAGNIFIC_API_KEY na Vercel.',
    403: 'O plano do Magnific não libera este arquivo.',
    404: 'Este arquivo não está mais disponível no Magnific.',
    429: 'O Magnific avisou que o limite foi atingido. Pode ser o total de downloads do dia ou muitas buscas seguidas.',
}


def pedir(caminho, params=()):
    url = API + caminho + ('?' + urlencode(params) if params else '')
    r = urllib.request.Request(url, headers={
        'x-magnific-api-key': chave(), 'Accept': 'application/json', 'Accept-Language': 'pt-BR', 'User-Agent': 'CreativeStudio/1'})
    try:
        with urllib.request.urlopen(r, timeout=25) as resp:
            return json.loads(resp.read(8_000_000))
    except urllib.error.HTTPError as e:
        raise Erro(502 if e.code == 401 or e.code >= 500 else e.code,
                   MENSAGENS.get(e.code, 'O Magnific não respondeu agora. Tente de novo em instantes.')) from None
    except (OSError, ValueError):
        raise Erro(502, 'O Magnific não respondeu agora. Tente de novo em instantes.') from None


def endereco_permitido(url):
    u = urlsplit(url)
    return u.scheme == 'https' and any((u.hostname or '').endswith(h) for h in HOSTS)


class SoHostsConhecidos(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not endereco_permitido(newurl):
            raise Erro(502, 'O Magnific mandou o arquivo para um endereço que o app não reconhece.')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def trazer(url):
    if not endereco_permitido(url):
        raise Erro(502, f'O arquivo veio de um endereço que o app não reconhece ({urlsplit(url).hostname}).')
    try:
        with urllib.request.build_opener(SoHostsConhecidos).open(
                urllib.request.Request(url, headers={'User-Agent': 'CreativeStudio/1'}), timeout=45) as r:
            dados = r.read(LIMITE_ARQUIVO + 1)
    except OSError:
        raise Erro(502, 'Não foi possível baixar o arquivo do Magnific. Tente de novo.') from None
    if len(dados) > LIMITE_ARQUIVO:
        raise Erro(413, 'O arquivo é grande demais para trazer por aqui. Baixe no site do Magnific.')
    return dados


def tipo_de(d):
    if d[:4] == b'\x89PNG':
        return 'image/png', 'png'
    if d[:3] == b'\xff\xd8\xff':
        return 'image/jpeg', 'jpg'
    if d[:4] == b'RIFF' and d[8:12] == b'WEBP':
        return 'image/webp', 'webp'
    if re.search(rb'<svg[\s>]', d[:65536], re.I):
        return 'image/svg+xml', 'svg'
    return None


def abrir(d):
    """Devolve a melhor imagem do arquivo. Em ZIP, prefere SVG, depois PNG, depois JPG."""
    if d[:4] != b'PK\x03\x04':
        t = tipo_de(d)
        return (d, *t) if t else None
    achados = []
    try:
        with zipfile.ZipFile(io.BytesIO(d)) as z:
            for i in z.infolist():
                n = i.filename.lower()
                ordem = next((k for k, e in enumerate(('.svg', '.png', '.jpg', '.jpeg')) if n.endswith(e)), None)
                if ordem is not None and '__macosx' not in n and i.file_size <= LIMITE_RESPOSTA:
                    achados.append((ordem, -i.file_size, i))
            for _, _, i in sorted(achados, key=lambda a: a[:2]):
                c = z.read(i)
                t = tipo_de(c)
                if t:
                    return (c, *t)
    except (zipfile.BadZipFile, RuntimeError, NotImplementedError):
        pass
    return None


def buscar(p):
    tipo, termo = p.get('tipo', 'icone'), p.get('termo', '').strip()[:80]
    if tipo not in TIPOS or len(termo) < 2:
        raise Erro(400, 'Digite pelo menos duas letras para buscar.')
    pagina = min(100, max(1, int(p['pagina']))) if p.get('pagina', '').isdigit() else 1
    if tipo == 'icone':
        q = [('term', termo), ('page', pagina), ('per_page', 40), ('thumbnail_size', '128')]
        if p.get('estilo') in ESTILOS:
            q.append(('filters[shape]', p['estilo']))
        j = pedir('/v1/icons', q)
        itens = [{'id': i['id'], 'nome': i.get('name') or 'Ícone', 'mini': (i.get('thumbnails') or [{}])[0].get('url')} for i in j.get('data', [])]
        m = (j.get('meta') or {}).get('pagination') or {}
    else:
        q = [('term', termo), ('page', pagina), ('limit', 30), ('order', 'relevance')]
        # Só vetores que têm SVG: EPS e AI não abrem no navegador.
        q += [('filters[content_type][vector]', 1), ('filters[vector][type]', 'svg')] if tipo == 'vetor' else [('filters[content_type][photo]', 1)]
        j = pedir('/v1/resources', q)
        itens = [{'id': i['id'], 'nome': i.get('title') or 'Imagem', 'mini': ((i.get('image') or {}).get('source') or {}).get('url')} for i in j.get('data', [])]
        m = j.get('meta') or {}
    itens = [i for i in itens if isinstance(i['id'], int) and i['mini'] and endereco_permitido(i['mini'])]
    return {'itens': itens, 'pagina': pagina, 'mais': bool(itens) and pagina < min(100, int(m.get('last_page') or 1))}


def baixar(p):
    tipo, rid = p.get('tipo'), p.get('id', '')
    if tipo not in TIPOS or not re.fullmatch(r'\d{1,15}', rid):
        raise Erro(400, 'Elemento inválido.')
    if tipo == 'icone':
        tentativas = [(f'/v1/icons/{rid}/download', [('format', 'svg')]), (f'/v1/icons/{rid}/download', [('format', 'png'), ('png_size', 512)])]
    elif tipo == 'vetor':
        tentativas = [(f'/v1/resources/{rid}/download/svg', ()), (f'/v1/resources/{rid}/download', ())]
    else:
        tentativas = [(f'/v1/resources/{rid}/download', [('image_size', t)]) for t in ('large', 'medium', 'small')]
    ultimo = Erro(422, 'Este arquivo não tem um formato que abre no navegador.')
    for caminho, q in tentativas:
        try:
            dados = pedir(caminho, q).get('data')
            for item in (dados if isinstance(dados, list) else [dados or {}])[:3]:
                r = abrir(trazer(item['url'])) if item.get('url') else None
                if r and len(r[0]) <= LIMITE_RESPOSTA:
                    return r
                if r:
                    ultimo = Erro(413, 'O arquivo é grande demais para trazer por aqui. Baixe no site do Magnific.')
        except Erro as e:
            if e.status in (429, 502):  # insistir não adianta e pode gastar downloads
                raise
            ultimo = e
    raise ultimo


class handler(BaseHTTPRequestHandler):
    def _enviar(self, status, corpo, tipo, extra=()):
        self.send_response(status)
        for k, v in (('Content-Type', tipo), ('Content-Length', str(len(corpo))), ('Cache-Control', 'no-store'),
                     ('X-Content-Type-Options', 'nosniff'), *extra):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(corpo)

    def _json(self, status, dados, extra=()):
        self._enviar(status, json.dumps(dados, ensure_ascii=False).encode(), 'application/json; charset=utf-8', extra)

    def do_GET(self):
        try:
            p = {k: v[0] for k, v in parse_qs(urlsplit(self.path).query).items()}
            acao, pronto = p.get('acao', 'status'), bool(chave())
            if acao == 'status':
                return self._json(200, {'app': 'creative-studio', 'configurado': pronto,
                                        'liberado': pronto and logado(self.headers.get('Authorization'))})
            if self.headers.get('X-Creative-Studio') != '1':
                raise Erro(403, 'Pedido recusado.')
            if not pronto:
                raise Erro(503, 'O Magnific ainda não foi configurado neste endereço.')
            if not logado(self.headers.get('Authorization')):
                raise Erro(401, 'Entre de novo no sistema para usar o Magnific.')
            if acao == 'buscar':
                return self._json(200, buscar(p))
            if acao == 'baixar':
                dados, tipo, ext = baixar(p)
                return self._enviar(200, dados, tipo, [
                    ('X-Extensao', ext), ('Content-Disposition', f'attachment; filename="magnific-{quote(p["id"])}.{ext}"'),
                    ('Content-Security-Policy', "default-src 'none'; sandbox")])
            raise Erro(404, 'Ação desconhecida.')
        except Erro as e:
            self._json(e.status, {'erro': e.mensagem})
        except Exception as e:  # nunca devolve detalhes internos
            print('erro interno:', type(e).__name__)
            self._json(500, {'erro': 'Algo falhou no servidor. Tente de novo.'})

    def log_message(self, *a):
        pass

import html, re, sys, pathlib
from promotions import admin_screens, agent_screens
here = pathlib.Path(__file__).parent
client = here.parents[2] / 'drim-home-fo/design/mockups/hifi-review.html'
base = re.search(r'<style>(.*?)</style>', client.read_text(encoding='utf8'), re.S).group(1)
fonts = pathlib.Path(sys.argv[1]).read_text(encoding='utf8') if len(sys.argv) > 1 else ''
out = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else here / 'admin-review.html'
MENU = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2.5 4.5h13M2.5 9h13M2.5 13.5h13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
CLOSE = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'

def nav(n, on='Identités'):
    count = f'<span class="adm__count">{n}</span>' if n else ''
    def group(label, links): return f'<div class="adm__group"><p class="adm__label">{label}</p>{links}</div>'
    current = ' is-on" aria-current="page'
    a = lambda t, more='': f'<a class="adm__link{current if t == on else ""}" href="#">{t}{more}</a>'
    return (group('À traiter', a('Identités', count) + a('Signalements') + a('Visites contestées') + a('Avis'))
        + group('Gestion', a('Utilisateurs') + a('Promotions') + a('Tarifs') + a('Réglages')) + group('Superadmin', a('Journal d’audit')))

def shell(page, n=4, after='', on='Identités'):
    return f'''<div class="adm"><aside class="adm__side"><div class="adm__brand"><span class="wordmark">DrymHome</span><span class="adm__tag">Admin</span></div>{nav(n, on)}</aside>
<div class="adm__main"><header class="adm__top"><button class="navbtn" type="button" aria-label="Ouvrir le menu">{MENU}</button><span class="wordmark">DrymHome</span><span class="grow"></span><span class="whoami"><span class="whoami__initial">C</span>Clarisse ▾</span></header>
<div class="adm__page">{page}</div>{after}</div></div>'''

people = [('Jean Mbarga', 'Agent', 'Agence Mbarga', 'Carte d’identité', '1re', 'Il y a 2 jours', True), ('Aïcha Njoya', 'Locataire', '', 'Passeport', '1re', 'Hier, 17:42', False),
    ('Paul Essomba', 'Agent', 'Essomba Immobilier', 'Carte d’identité', '2e', 'Aujourd’hui, 08:15', False), ('Grâce Fotso', 'Locataire', '', 'Carte d’identité', '1re', 'Aujourd’hui, 10:03', False)]
rows = ''.join(f'<tr><td><b>{n}</b>{f"<span class=adm-muted>{ag}</span>" if ag else ""}</td><td>{r}</td><td>{d}</td><td>{t}</td><td class="{"adm-late" if l else ""}">{w}</td><td><button class="btn" type="button">Vérifier</button></td></tr>' for n, r, ag, d, t, w, l in people)
cards = ''.join(f'<a href="#"><b>{n}</b><span class="{"adm-late" if l else "adm-muted"}">{w}</span><span class="adm-muted">{r}, {d.lower()}</span><span class="adm-muted">{t} demande</span></a>' for n, r, ag, d, t, w, l in people)
liste = f'''<div><h1>Identités à vérifier</h1><p class="adm-muted">4 personnes attendent. La plus ancienne est en haut.</p></div>
<section class="card"><table class="adm-queue"><thead><tr><th>Personne</th><th>Compte</th><th>Document</th><th>Demande</th><th>Envoyée</th><th></th></tr></thead><tbody>{rows}</tbody></table><div class="adm-cards">{cards}</div></section>'''

def doc(kind, title, label): return f'<figure class="adm-doc adm-doc--{kind}"><figcaption>{title}<a class="link link--target" href="#">Agrandir</a></figcaption><div class="photo">{label}</div></figure>'
fiche = f'''<div class="adm-who"><div><a class="link link--target" href="#">← Identités à vérifier</a><h1>Jean Mbarga</h1><p class="adm-muted">Agent, carte d’identité, 1re demande, envoyée il y a 2 jours</p></div></div>
<div class="adm-check"><div class="adm-docs"><div class="adm-docs__pair">{doc('card','Recto','Recto du document')}{doc('card','Verso','Verso du document')}</div>{doc('face','Photo de la personne','Photo envoyée')}</div>
<div class="adm-docs__pair"><section class="card adm-facts"><h2>À comparer</h2><ul><li>Le document porte le nom Jean Mbarga.</li><li>Le visage est le même sur la photo et le document.</li><li>Le document est lisible et n’a pas expiré.</li></ul></section>
<section class="card adm-facts"><h2>Compte agent</h2><dl><div><dt>Agence</dt><dd>Agence Mbarga</dd></div><div><dt>Quartiers</dt><dd>Bastos, Bonapriso</dd></div><div><dt>Quartier proposé</dt><dd>Odza</dd></div><div><dt>Expérience</dt><dd>6 ans</dd></div><div><dt>Téléphone</dt><dd>+237 6 00 00 00 00</dd></div></dl></section></div></div>'''
decide = '<div class="adm-decide"><p class="adm-muted">Jean recevra votre décision par e-mail.</p><button class="btn btn--refuse" type="button">Refuser</button><button class="btn btn--primary" type="button">Approuver</button></div>'

def modal(box): return f'<div class="adm-modal">{shell(fiche, 4, decide)}<div class="scrim"></div><section class="adm-box" role="dialog" aria-modal="true">{box}</section></div>'
approuver = modal('<h2>Approuver l’identité de Jean Mbarga ?</h2><p>Le badge « Identité vérifiée » apparaîtra sur son compte et Jean pourra publier ses annonces.</p><p class="adm-muted">Cette décision ne peut pas être annulée ici.</p><div class="adm-box__actions"><button class="btn" type="button">Annuler</button><button class="btn btn--primary" type="button">Approuver</button></div>')
refuser = modal('''<h2>Refuser l’identité de Jean Mbarga</h2><div class="field"><span class="field__label">Motif</span><div class="adm-reasons"><span class="chip chip--on">Photo floue</span><span class="chip">Nom différent</span><span class="chip">Document expiré</span><span class="chip">Visage non reconnu</span></div></div>
<label class="field"><span class="field__label">Message pour Jean</span><span class="adm-area">La photo du verso est floue. Reprenez-la à la lumière du jour, sans couper les bords.</span><span class="field__hint">Jean lira ce message mot pour mot. 1 000 caractères au plus.</span></label>
<p class="adm-muted">Jean pourra envoyer de nouveaux documents dans 24 heures.</p><div class="adm-box__actions"><button class="btn" type="button">Annuler</button><button class="btn btn--danger" type="button">Refuser</button></div>''')
connexion = '''<div class="adm-signin"><section class="card adm-signin__card"><div class="adm__brand" style="padding:0"><span class="wordmark">DrymHome</span><span class="adm__tag">Admin</span></div><h1>Connexion</h1>
<label class="field"><span class="field__label">E-mail</span><span class="input"></span></label><label class="field"><span class="field__row"><span class="field__label">Mot de passe</span><a class="link link--target" href="#">Afficher</a></span><span class="input"></span></label>
<button class="btn btn--primary btn--block" type="button">Se connecter</button><p class="fineprint">Réservé à l’équipe DrymHome.</p></section></div>'''
vide = shell('<div><h1>Identités à vérifier</h1></div><section class="card adm-blank"><h2>Personne n’attend</h2><p class="adm-muted">Les nouvelles demandes apparaîtront ici, la plus ancienne en haut.</p><button class="btn" type="button">Actualiser</button></section>', 0)
def st(label, body): return f'<div class="card state"><p class="field__label">{label}</p>{body}</div>'
etats = shell('<div><h1>Autres états</h1><p class="adm-muted">Ces cas remplacent une partie d’un écran.</p></div><div class="adm-sts">'
 + st('Connexion sans droits', '<p class="notice">Ce compte n’a pas accès à l’administration.</p><p class="adm-muted">Le message s’affiche au-dessus du formulaire.</p>')
 + st('Document impossible à ouvrir', '<div class="adm-oops"><b>Ce document ne s’ouvre pas</b><button class="btn" type="button">Réessayer</button></div><p class="adm-muted">« Approuver » reste désactivé tant qu’un document manque.</p>')
 + st('Déjà traité par quelqu’un d’autre', '<p class="notice">Cette demande vient d’être traitée par une autre personne de l’équipe.</p><button class="btn btn--primary" type="button">Voir la demande suivante</button>')
 + st('Document déjà utilisé', '<p class="notice">Ce numéro de document appartient déjà à un autre compte vérifié. Vous ne pouvez pas approuver cette demande.</p><button class="btn btn--refuse" type="button">Refuser</button>')
 + st('Dernière demande possible', '<p class="notice"><span><b>3e demande sur 3.</b> Si vous refusez, cette personne ne pourra plus envoyer de documents.</span></p>')
 + st('Locataire avec un passeport', '<p>Une seule page de document et la photo. La carte « Compte agent » n’apparaît pas.</p>') + '</div>')
menu = f'''<div class="adm-modal">{shell(liste)}<div class="scrim"></div><nav class="drawer" aria-label="Menu"><div class="drawer__head"><span class="adm__brand" style="padding:0"><span class="wordmark">DrymHome</span><span class="adm__tag">Admin</span></span><button class="drawer__close" type="button" aria-label="Fermer le menu">{CLOSE}</button></div><div class="drawer__body" style="display:grid;align-content:start;gap:16px">{nav(4)}</div></nav></div>'''

screens = [('connexion', '1. Sign-in', connexion), ('liste', '2. Identity checks: list', shell(liste)), ('fiche', '3. One person', shell(fiche, 4, decide)), ('approuver', '4. Approve', approuver),
    ('refuser', '5. Reject', refuser), ('vide', '6. Nobody waiting', vide), ('etats', '7. Other states', etats), ('menu', '8. Phone menu', menu)]
def signin(body): return f'<div class="signin"><section class="card signin__card"><div class="adm__brand" style="padding:0"><span class="wordmark">DrymHome</span><span class="adm__tag">Admin</span></div>{body}</section></div>'.replace('class="signin"', 'class="adm-signin"').replace('signin__card"', 'adm-signin__card"')
CODE = '<label class="field"><span class="field__label">Code à 6 chiffres</span><span class="input adm-code">{}</span></label>'
STEP2 = [
    ('activer', '1. First sign-in: turn it on', signin('<h1>Protégez votre compte</h1><p class="adm-muted">Un code sera demandé à chaque connexion, en plus du mot de passe.</p><ol class="adm-steps"><li>Installez une application d’authentification sur votre téléphone, comme Google Authenticator.</li><li>Scannez ce code avec l’application.</li><li>Écrivez le code qu’elle affiche.</li></ol><div class="photo adm-qr">Code QR</div><p class="fineprint">Vous ne pouvez pas scanner ? Écrivez cette clé dans l’application :<br><b class="adm-key">ABCD EFGH IJKL MNOP</b></p>' + CODE.format('') + '<button class="btn btn--primary btn--block" type="button">Activer</button>')),
    ('secours', '2. Recovery codes, shown once', signin('<h1>Gardez vos codes de secours</h1><p>Si vous perdez votre téléphone, un de ces codes vous permettra d’entrer. Chaque code ne sert qu’une fois.</p><ul class="adm-codes">' + ''.join(f'<li>{c}</li>' for c in ('a1b2-c3d4', 'e5f6-g7h8', 'j9k1-m2n3', 'p4q5-r6s7', 't8u9-v1w2', 'x3y4-z5a6', 'b7c8-d9e1', 'f2g3-h4j5')) + '</ul><p class="notice">Vous ne reverrez plus ces codes. Notez-les ou imprimez-les, mais pas sur votre téléphone.</p><button class="btn btn--block" type="button">Copier les codes</button><button class="btn btn--primary btn--block" type="button">J’ai gardé mes codes</button>')),
    ('code', '3. Every sign-in after that', signin('<h1>Votre code</h1><p class="adm-muted">Ouvrez votre application d’authentification et écrivez le code affiché pour DrymHome.</p>' + CODE.format('') + '<button class="btn btn--primary btn--block" type="button">Continuer</button><a class="link link--target" href="#">Utiliser un code de secours</a><a class="link link--target" href="#">Revenir à la connexion</a>')),
    ('faux', '4. Wrong code', signin('<h1>Votre code</h1><p class="adm-muted">Ouvrez votre application d’authentification et écrivez le code affiché pour DrymHome.</p>' + CODE.format('<span style="color:var(--color-ink)">482 913</span>').replace('</label>', '<span class="field__error">Ce code n’est pas le bon, ou il a expiré. Essayez avec le nouveau code affiché.</span></label>') + '<button class="btn btn--primary btn--block" type="button">Continuer</button><a class="link link--target" href="#">Utiliser un code de secours</a><a class="link link--target" href="#">Revenir à la connexion</a>')),
    ('trop', '5. Too many tries', signin('<h1>Votre code</h1><p class="notice">Trop d’essais. Réessayez dans 1 minute.</p>' + CODE.format('') + '<button class="btn btn--primary btn--block" type="button" disabled style="opacity:.5">Continuer</button><a class="link link--target" href="#">Revenir à la connexion</a>')),
    ('perdu', '6. Lost phone', signin('<h1>Code de secours</h1><p class="adm-muted">Écrivez un des codes gardés quand vous avez activé la protection.</p><label class="field"><span class="field__label">Code de secours</span><span class="input"></span></label><button class="btn btn--primary btn--block" type="button">Continuer</button><p class="fineprint">Vous n’avez plus vos codes ? Le superadministrateur peut remettre la protection à zéro.</p><a class="link link--target" href="#">Utiliser l’application</a>')),
]
TITLE = 'Admin: identity checks, to review'
if len(sys.argv) > 3 and sys.argv[3] == 'step2':
    screens, TITLE = STEP2, 'Admin: second sign-in step, to review'
if len(sys.argv) > 3 and sys.argv[3] == 'promotions':
    screens, TITLE = admin_screens(shell, st), 'Admin: promotions, to review'
if len(sys.argv) > 3 and sys.argv[3] == 'agents':
    screens, TITLE = agent_screens(client.read_text(encoding='utf8')), 'Agents: end of a promotion or subscription, to review'
BOARD = '''html,body{width:max-content;margin:0}body{background:#EFEAE3;padding:120px;display:flex;flex-direction:column;gap:120px;align-items:flex-start}
.b-title{font-family:var(--font-display);font-weight:700;font-size:72px;line-height:1.1;margin:0;white-space:nowrap}.b-row{display:flex;flex-direction:column;gap:48px;align-items:flex-start}
.b-sub{font-family:var(--font-ui);font-weight:600;font-size:40px;line-height:1.2;margin:0;white-space:nowrap}.b-screens{display:flex;gap:80px;align-items:flex-start}.b-item{display:flex;flex-direction:column;gap:16px;flex:none}
.b-label{font-family:var(--font-ui);font-weight:600;font-size:22px;line-height:1.3;color:#6B6560;white-space:nowrap}.device{--frame-h:780px;height:auto!important;min-height:780px;overflow:hidden;flex:none}.frame{min-height:780px}'''
body = '<h1 class="b-title">' + TITLE + '</h1>'
for w, label in ((1280, 'Desktop, 1280 px'), (375, 'Phone, 375 px')):
    items = ''.join(f'<div class="b-item"><div class="b-label">{html.escape(t)}</div><div class="device" id="{i}-{w}" style="width:{w}px"><div class="frame">{m}</div></div></div>' for i, t, m in screens if not (i == 'menu' and w == 1280))
    body += f'<section class="b-row"><h2 class="b-sub">{label}</h2><div class="b-screens">{items}</div></section>'
capture = '<script src="https://mcp.figma.com/mcp/html-to-design/capture.js" async></script>' if fonts else ''
out.write_text(f'<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>DrymHome admin mockups</title><style>{fonts}\n{base}\n{(here / "admin.css").read_text(encoding="utf8")}\n{BOARD}</style>{capture}</head><body>{body}</body></html>', encoding='utf8')

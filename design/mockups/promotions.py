import re


def tidy(screens):
    glue = lambda m: re.sub(r' ([?:»])', '\u00a0\\1', m.replace('« ', '«\u00a0'))
    return [(key, label, re.sub(r'>[^<]+<', lambda m: glue(m.group()), body)) for key, label, body in screens]


def admin_screens(shell, st):
    chip = lambda kind, text: f'<span class="adm-state adm-state--{kind}">{text}</span>'
    promos = [('Offre de lancement', 'Agent Pro', 'Tous les agents', '15 janvier au 30 juin 2027', '238 agents', 'on', 'En cours'),
        ('Rentrée à Makepe', 'Agent Pro', 'Agents de 3 quartiers', '1er au 30 septembre 2027', '64 agents aujourd’hui', 'soon', 'Prévue'),
        ('Essai de décembre', 'Agent Pro', 'Inscrits avant le 1er décembre', '5 au 20 décembre 2026', '41 agents', 'off', 'Terminée')]
    rows = ''.join(f'<tr><td><b>{n}</b><span class="adm-muted">{p}</span></td><td>{chip(k, s)}</td><td>{w}</td><td>{d}</td><td>{c}</td><td><button class="btn" type="button">Voir</button></td></tr>' for n, p, w, d, c, k, s in promos)
    cards = ''.join(f'<a href="#"><b>{n}</b>{chip(k, s)}<span class="adm-muted">{d}</span><span class="adm-muted">{c}</span><span class="adm-muted adm-wide">{w}</span></a>' for n, p, w, d, c, k, s in promos)
    switch = lambda on: f'<span class="adm-switch{" is-on" if on else ""}" role="switch" aria-checked="{"true" if on else "false"}"><i></i></span>'
    offers = ''.join(f'<li><div><b>{n}</b><span class="adm-muted">{t}</span></div>{switch(on)}</li>' for n, t, on in (
        ('Essai à l’inscription', 'Agent Pro pendant 30 jours pour chaque nouvel agent', True),
        ('Identité vérifiée', 'Agent Pro pendant 30 jours après la vérification', True),
        ('Parrainage', 'Agent Pro pendant 30 jours pour le parrain et le filleul', True)))
    liste = f'''<div class="adm-head"><div><h1>Promotions</h1><p class="adm-muted">Donnez une formule payante à des agents pour une durée limitée.</p></div><button class="btn btn--primary" type="button">Créer une promotion</button></div>
<section class="card"><table class="adm-queue"><thead><tr><th>Promotion</th><th>État</th><th>Pour qui</th><th>Période</th><th>Agents</th><th></th></tr></thead><tbody>{rows}</tbody></table><div class="adm-cards">{cards}</div></section>
<section class="card adm-facts"><h2>Offres automatiques</h2><p class="adm-muted">Elles s’appliquent sans date de fin. Les désactiver ne retire rien aux agents qui les ont déjà.</p><ul class="adm-offers">{offers}</ul></section>'''

    field = lambda label, value, hint='', filled=True, error='': f'<label class="field"><span class="field__label">{label}</span><span class="input{" input--filled" if filled else ""}{" input--error" if error else ""}">{value}</span>{f"<span class=field__error>{error}</span>" if error else ""}{f"<span class=field__hint>{hint}</span>" if hint else ""}</label>'
    dates = lambda: '<div class="row-2">' + field('Premier jour', '15 janvier 2027') + field('Dernier jour', '30 juin 2027') + '</div>'
    steps = '''<ol class="adm-dates"><li><b>15 janvier</b><span>Les agents reçoivent Agent Pro et un e-mail.</span></li><li><b>24 juin</b><span>Premier rappel, puis les 1er, 5 et 7 juillet.</span></li><li><b>30 juin</b><span>Dernier jour de la promotion.</span></li><li><b>1er au 7 juillet</b><span>7 jours de plus, déjà prévus pour toutes les formules.</span></li><li><b>8 juillet</b><span>Chaque agent garde 2 annonces en ligne. Les autres passent en brouillon.</span></li></ol>'''
    def form(name, some, count, note):
        choice = '<span class="chip">Tous les agents</span><span class="chip chip--on">Certains agents</span>' if some else '<span class="chip chip--on">Tous les agents</span><span class="chip">Certains agents</span>'
        group = f'''<div class="picker"><span class="field__label">Quartiers</span><div class="picker__box"><span class="chip">Bonamoussadi ✕</span><span class="chip">Makepe ✕</span><span class="chip">Akwa ✕</span></div><span class="field__hint">Au moins un de ces quartiers. Laissez vide pour tous.</span></div>
<div class="row-2">{field('Inscrits à partir du', 'Choisir une date', filled=False)}{field('Inscrits jusqu’au', 'Choisir une date', filled=False)}</div><p class="field__hint adm-tight">Facultatif.</p>''' if some else ''
        return f'''<div><a class="link link--target" href="#">← Promotions</a><h1>Créer une promotion</h1></div>
<div class="adm-check adm-check--form"><section class="card adm-facts">{field('Nom', name, 'Les agents verront ce nom.')}
{field('Formule offerte', 'Agent Pro : annonces en ligne illimitées')}{dates()}
<div class="field"><span class="field__label">Pour qui</span><div class="adm-reasons">{choice}</div></div>{group}</section>
<div class="adm-docs__pair"><section class="card adm-facts"><h2>Agents concernés</h2><p class="adm-big">{count}</p><p class="adm-muted">{note}</p></section>
<section class="card adm-facts"><h2>Ce qui va se passer</h2>{steps}</section></div></div>'''
    everyone = form('Offre de lancement', False, 238, 'aujourd’hui. Les agents qui s’inscrivent pendant la promotion la recevront aussi.')
    group = form('Offre trois quartiers', True, 64, 'aujourd’hui, sur 238. Un agent qui remplit ces conditions plus tard recevra aussi la promotion.')
    bar = '<div class="adm-decide"><p class="adm-muted">Vous vérifierez le résumé avant de confirmer.</p><button class="btn" type="button">Annuler</button><button class="btn btn--primary" type="button">Continuer</button></div>'

    S = lambda page, after='': shell(page, 4, after, 'Promotions')
    modal = lambda page, box, after='': f'<div class="adm-modal">{S(page, after)}<div class="scrim"></div><section class="adm-box" role="dialog" aria-modal="true">{box}</section></div>'
    actions = lambda label, kind='primary', back='Annuler': f'<div class="adm-box__actions"><button class="btn" type="button">{back}</button><button class="btn btn--{kind}" type="button">{label}</button></div>'
    confirm = modal(everyone, '<h2>Créer la promotion « Offre de lancement » ?</h2><p>238 agents recevront Agent Pro du 15 janvier au 30 juin 2027.</p><p>Vous pourrez changer la date de fin ou l’arrêter plus tôt. La formule et les agents concernés ne changeront plus après le premier jour.</p>' + actions('Créer la promotion', back='Revenir'), bar)

    facts = lambda items: '<dl>' + ''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in items) + '</dl>'
    fiche = f'''<div class="adm-head"><div><a class="link link--target" href="#">← Promotions</a><h1>Offre de lancement</h1><p class="adm-inline">{chip('on', 'En cours')}<span class="adm-muted">Encore 119 jours</span></p></div><div class="adm-actions"><button class="btn" type="button">Changer la date de fin</button><button class="btn btn--refuse" type="button">Arrêter</button></div></div>
<div class="adm-stats"><section class="card"><span class="adm-muted">Agents avec la promotion</span><b>238</b></section><section class="card"><span class="adm-muted">Ont plus de 2 annonces en ligne</span><b>57</b></section><section class="card"><span class="adm-muted">Annonces qui passeront en brouillon</span><b>143</b></section></div>
<div class="adm-check adm-check--form"><section class="card adm-facts"><h2>Dates</h2>{steps}</section>
<div class="adm-docs__pair"><section class="card adm-facts"><h2>Résumé</h2>{facts((('Formule offerte', 'Agent Pro'), ('Pour qui', 'Tous les agents'), ('Période', '15 janvier au 30 juin 2027'), ('Créée par', 'Clarisse, le 12 janvier 2027')))}</section></div></div>'''
    fin = modal(fiche, '<h2>Changer la date de fin</h2>' + field('Dernier jour', '31 août 2027', 'Aujourd’hui : 30 juin 2027.') + '<p>Les 238 agents garderont Agent Pro jusqu’au 31 août. Leurs annonces en trop passeront en brouillon le 8 septembre. Les rappels suivront la nouvelle date.</p>' + actions('Enregistrer'))
    stop = modal(fiche, '<h2>Arrêter « Offre de lancement » ?</h2><p>Les 238 agents garderont Agent Pro encore 7 jours, jusqu’au 10 mars. Ensuite, 143 annonces de 57 agents passeront en brouillon.</p><p>Chaque agent sera prévenu par e-mail aujourd’hui, puis 3 jours et 1 jour avant.</p><p class="adm-muted">Une promotion arrêtée ne peut pas reprendre. Vous pourrez en créer une nouvelle.</p>' + actions('Arrêter la promotion', 'danger'))
    vide = S('<div class="adm-head"><div><h1>Promotions</h1></div></div><section class="card adm-blank"><h2>Aucune promotion</h2><p class="adm-muted">Créez-en une pour offrir une formule payante à des agents pendant une période.</p><button class="btn btn--primary" type="button">Créer une promotion</button></section><section class="card adm-facts"><h2>Offres automatiques</h2><p class="adm-muted">Elles s’appliquent sans date de fin. Les désactiver ne retire rien aux agents qui les ont déjà.</p><ul class="adm-offers">' + offers + '</ul></section>')
    etats = S('<div><h1>Autres états</h1><p class="adm-muted">Ces cas remplacent une partie d’un écran.</p></div><div class="adm-sts">'
        + st('Fin avant le début', '<div class="row-2">' + field('Premier jour', '15 janvier 2027') + field('Dernier jour', '10 janvier 2027', error='Choisissez une date après le 15 janvier.') + '</div>')
        + st('Personne dans le groupe', '<p class="adm-big">0</p><p class="notice">Aucun agent ne remplit ces conditions aujourd’hui. Vous pouvez quand même créer la promotion : elle servira aux futurs agents.</p>')
        + st('Promotion prévue', f'<p>{chip("soon", "Prévue")}</p><p>Tout peut encore changer avant le premier jour.</p><div class="adm-box__actions adm-left"><button class="btn" type="button">Modifier</button><button class="btn btn--refuse" type="button">Supprimer</button></div>')
        + st('Promotion terminée', f'<p>{chip("off", "Terminée")}</p><p>238 agents l’ont reçue. 143 annonces de 57 agents sont passées en brouillon le 8 juillet.</p>')
        + st('Un agent qui paie déjà', '<p>Son abonnement continue normalement. La promotion ne le remplace pas et ne l’allonge pas.</p><p class="adm-muted">Note pour vous, pas un écran.</p>')
        + st('Offre automatique désactivée', f'<ul class="adm-offers"><li><div><b>Parrainage</b><span class="adm-muted">Désactivé depuis le 3 mars 2027</span></div>{switch(False)}</li></ul>') + '</div>')
    return tidy([('liste', '1. All promotions', S(liste)), ('creer', '2. Create, for all agents', S(everyone, bar)), ('groupe', '3. Create, for some agents', S(group, bar)), ('confirmer', '4. Check before creating', confirm), ('fiche', '5. One promotion, running', S(fiche)),
        ('fin', '6. Change the end date', fin), ('arreter', '7. Stop early', stop), ('vide', '8. No promotion yet', vide), ('etats', '9. Other states', etats)])


def agent_screens(source):
    template = re.search(r'<template id="screen-mes-annonces">(.*?)</template>', source, re.S).group(1)
    head = template.split('<div class="work')[0]
    homes = [('Façade', 'Appartement 2 chambres à Makepe', '120 000 FCFA/mois', 14, 5), ('Jardin', 'Villa 4 chambres à Bonamoussadi', '45 000 000 FCFA', 9, 6), ('Séjour', 'Studio à Akwa', '95 000 FCFA/mois', 9, 2), ('Entrée', 'Duplex à Bonapriso', '350 000 FCFA/mois', 3, 1)]
    count = lambda n, one, many: f'{n} {one if n < 2 else many}'
    meta = lambda s, v: f'{count(s, "enregistrement", "enregistrements")} · {count(v, "visite demandée", "visites demandées")}'
    keep = '<span class="agt-keep">✓ À garder</span>'
    def rows(kept=0): return '<ul class="rows">' + ''.join(f'<li class="card lrow"><div class="photo photo--4x3">{p}</div><div class="lrow__text"><b>{t}</b><span>{c}</span><span class="tile__meta">{meta(s, v)}</span>{keep if i < kept else ""}</div><div class="lrow__actions"><button class="btn" type="button">Voir</button><button class="btn" type="button">Archiver</button></div></li>' for i, (p, t, c, s, v) in enumerate(homes)) + '</ul>'
    tabs = lambda live, drafts: f'<nav class="tabs" aria-label="État des annonces"><a class="is-on" href="#" aria-current="page">En ligne ({live})</a><a href="#">Brouillons ({drafts})</a><a href="#">Archivées (1)</a><a href="#">Louées ou vendues (4)</a></nav>'
    title = '<div class="work__head"><h1>Mes annonces</h1><button class="btn btn--primary" type="button">Nouvelle annonce</button></div>'
    alert = lambda label, text, action='': f'<section class="card status agt-alert"><span class="status__label">{label}</span><p>{text}</p>{action}</section>'
    btn = lambda text, primary=False: f'<div><button class="btn{" btn--primary" if primary else ""}" type="button">{text}</button></div>'
    before = head + f'<div class="work">{title}' + alert('« Offre de lancement » se termine le 30 juin', 'Vos 4 annonces restent en ligne jusqu’au 7 juillet. Ensuite, la formule gratuite en permet 2. Choisissez lesquelles garder.', btn('Choisir mes annonces', True)) + tabs(4, 1) + rows() + '</div>'
    picks = ''.join(f'<li><label class="card lrow lrow--pick"><span class="box{" is-on" if i in (0, 3) else ""}">{"✓" if i in (0, 3) else ""}</span><div class="photo photo--4x3">{p}</div><div class="lrow__text"><b>{t}</b><span>{c}</span><span class="tile__meta">{meta(s, v)}</span></div></label></li>' for i, (p, t, c, s, v) in enumerate(homes))
    choose = head + f'<div class="work work--narrow"><div><h1>Quelles annonces garder en ligne ?</h1><p class="lede">Le 8 juillet, votre compte passe à la formule gratuite : 2 annonces en ligne. Les autres iront dans vos brouillons. Rien n’est supprimé.</p></div><div class="work__head"><b>2 sur 2 choisies</b></div><div class="meter" role="img" aria-label="2 annonces choisies sur 2"><i style="width:100%"></i></div><ul class="rows">{picks}</ul>' + btn('Enregistrer mon choix', True) + '<p class="fineprint">Vous pouvez changer d’avis jusqu’au 7 juillet. Sans choix de votre part, nous gardons les annonces les plus enregistrées, puis celles qui reçoivent le plus de demandes de visite.</p></div>'
    kept_homes = [homes[0], homes[3], homes[1], homes[2]]
    homes[:] = kept_homes
    chosen = head + f'<div class="work">{title}' + alert('« Offre de lancement » se termine le 30 juin', 'Vos 4 annonces restent en ligne jusqu’au 7 juillet. Ensuite, vous garderez les 2 que vous avez choisies.', btn('Changer mon choix')) + tabs(4, 1) + rows(2) + '</div>'
    homes[:] = kept_homes[:2]
    after = head + f'<div class="work">{title}' + alert('« Offre de lancement » est terminée', '2 annonces sont restées en ligne et 2 sont dans vos brouillons. Pour en publier une autre, archivez-en une.', btn('Voir mes brouillons')) + tabs(2, 3) + rows() + '</div>'
    mail = lambda label, subject, body: f'<div class="card state"><p class="eyebrow">{label}</p><b>{subject}</b>{body}</div>'
    p = lambda *lines: ''.join(f'<p class="agt-line">{x}</p>' for x in lines)
    cta = lambda t: f'<div><button class="btn btn--primary" type="button">{t}</button></div>'
    states = head + '<div class="states">' + mail('E-mail, au début', 'Agent Pro vous est offert jusqu’au 30 juin', p('Bonjour Jean,', 'Avec « Offre de lancement », vous publiez autant d’annonces que vous voulez jusqu’au 30 juin. Vous n’avez rien à payer.') + cta('Voir mes annonces')) \
        + mail('E-mail, 14 jours avant', 'Choisissez les annonces à garder', p('Bonjour Jean,', '« Offre de lancement » se termine le 30 juin. Vos 4 annonces restent en ligne jusqu’au 7 juillet, puis la formule gratuite en permet 2.', 'Même message 7 et 3 jours avant, avec le nombre de jours restants.') + cta('Choisir mes annonces')) \
        + mail('E-mail, la veille', 'Dernier jour pour choisir vos annonces', p('Bonjour Jean,', 'Demain, 2 de vos 4 annonces passeront en brouillon. Sans choix de votre part, nous garderons « Appartement 2 chambres à Makepe » et « Villa 4 chambres à Bonamoussadi ».') + cta('Choisir mes annonces')) \
        + mail('E-mail, le jour même', '2 annonces sont passées en brouillon', p('Bonjour Jean,', '« Offre de lancement » est terminée. Vous gardez 2 annonces en ligne. Les 2 autres sont dans vos brouillons et rien n’est supprimé.') + cta('Voir mes brouillons')) \
        + mail('Agent qui a 2 annonces ou moins', 'Rien ne change pour vos annonces', p('« Offre de lancement » se termine le 30 juin. Vos 2 annonces restent en ligne avec la formule gratuite.', 'Cet agent reçoit un seul e-mail, 14 jours avant.')) \
        + mail('Tableau de bord, pendant la promotion', 'Annonces en ligne : 4', p('Agent Pro vous est offert jusqu’au 30 juin : annonces illimitées.')) \
        + mail('Abonnement payé qui se termine', 'Votre abonnement se termine le 30 juin', p('Mêmes rappels et même choix que pour une promotion.')) + '</div>'
    return tidy([('avant', '1. My listings, end approaching', before), ('choisir', '2. Choose what to keep', choose), ('choisi', '3. After choosing', chosen), ('apres', '4. After the end', after), ('messages', '5. Emails and other states', states)])

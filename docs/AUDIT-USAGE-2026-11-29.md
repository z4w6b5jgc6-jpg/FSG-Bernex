# Audit d'usage : cohérence, visibilité, retours et lisibilité (29 novembre 2026)

Objectif fixé par le coach : un programme **cohérent, fiable et facile d'utilisation**, des séances **visibles par les athlètes**, des **retours en sécurité**, et des séances **compréhensibles et lisibles par tous**.

Méthode :
- lecture du code du parcours athlète (accueil, séances, détail d'une séance, retour, messages) et des règles de la base ;
- jeu d'essai réaliste en mode démo : groupe U18, une athlète, une séance « Lundi S05 – Sprint – Introduction vitesse prolongée » de 12 exercices en 5 parties ;
- captures sur iPhone 13 et iPad ;
- contrôle automatique d'accessibilité (axe-core, critères WCAG 2 AA), en mode clair et en mode sombre.

## Synthèse

| Axe | État | Point principal |
|---|---|---|
| Retours en sécurité | **Bon** | Chaque athlète ne voit que ses retours ; seuls les coachs du club les lisent. |
| Visibilité des séances | **À régler** | Par défaut, le contenu n'apparaît que **1 h avant** la séance : titre « Entraînement » et rien d'autre jusque-là. |
| Lisibilité des séances | **Insuffisant** | La séance s'affiche comme un formulaire de saisie : **9 écrans d'iPhone, 64 champs et 98 boutons** pour 12 exercices. |
| Accessibilité | **À corriger** | Contraste trop faible du texte gris (34 éléments sur la page séance), pastilles illisibles, très petits caractères. |
| Facilité d'utilisation (coach) | **Moyen** | 13 entrées de menu, deux « Sources » différentes, deux chemins d'import. |
| Fiabilité | **Bon, à surveiller** | 188 tests automatiques et règles de la base testées ; un retour saisi hors réseau est perdu. |

## 1. Visibilité des séances pour les athlètes

**V1. Contenu caché jusqu'à 1 h avant (réglage par défaut).**
- La règle d'ouverture vaut « 1 h avant le début » quand rien n'est réglé (`lib/release.ts`, fonction `assignment_released` dans la base). Avant ce moment, l'athlète voit seulement « Entraînement », l'heure et le lieu, sans le titre, le type, le contenu ni la note du coach (par exemple « Prends tes pointes »).
- Conséquence : impossible de se préparer (matériel, alimentation, mental), et contradictoire avec « les programmes doivent être visibles ».
- Le réglage existe déjà : **Réglages → « Quand les athlètes voient le contenu »**, avec « dès la planification » ou « le jour de la séance ».
- Recommandation : choisir « dès la planification » ou « le jour même ». Avec la règle « 1 h avant », montrer au moins le **titre, le type de séance et la note** à l'avance.

**V2. Aperçu partiel sur l'accueil.** La carte « Aujourd'hui » ne montre que les 3 premiers exercices, ceux de l'échauffement. Le cœur de la séance n'y apparaît jamais.

**V3. Athlète sans groupe.** Un athlète inscrit par le lien général sans choisir de groupe ne reçoit aucune séance tant que le coach ne l'a pas placé dans un groupe (« Nouvelles inscriptions »). Il n'en est pas averti.

## 2. Lisibilité et compréhension des séances

**L1. La séance est un formulaire, pas un programme (point majeur).**
- La page séance de l'athlète (`WorkoutTracker`) affiche, pour **chaque** exercice :
  - une carte « PRÉVU » ;
  - un encadré « DERNIÈRE RÉALISATION » ;
  - une grille Série / Rép. réelles / Résultat réel / Fait ;
  - les boutons « + Charge kg », « + Ligne réalisée » et « Enregistrer ».
- Mesure sur iPhone pour 12 exercices : **7 665 px de haut, soit environ 9 écrans**, avec 64 champs et 98 boutons. Le footing d'échauffement demande autant de saisie qu'un squat.
- Les 5 parties de la séance (échauffement, éducatifs, corps, renforcement, retour au calme) se perdent entre les cartes. On ne peut pas lire la séance d'un coup d'œil.
- Recommandation :
  - ouvrir la séance en **mode lecture** : une liste compacte par partie, avec les allures personnelles ;
  - réserver la saisie (« Noter mes séries ») aux exercices où elle sert : musculation, chronos, sauts.

**L2. Formulations abrégées.**
- La consigne est assemblée ainsi : « 3 × 1 × 150 m · récup 6' · 90 % ». Les « × » enchaînés (séries × répétitions × distance) et les notations ' et " ne sont pas évidents pour un athlète de 15 ans.
- Recommandation : « 3 fois 150 m à 90 % · récupération 6 min » ; « 4 séries de 6 répétitions · 40 kg ».

**L3. Jargon visible par l'athlète.** « Charge 420 UA » après le retour, « RPE », « % VMA », « journal », « Fin de séance ↓ ». Recommandation : supprimer « UA » côté athlète et expliquer VMA en une phrase.

## 3. Accessibilité, ou « lisible par tous »

**A1. Contraste insuffisant du texte gris.**
- Le gris `--muted` (#64748b) sur le fond clair #f3f5f6 donne un contraste de **4,35:1**, sous le minimum WCAG de 4,5:1.
- La page séance compte **34 éléments** en défaut : date et lieu, « PRÉVU », « DERNIÈRE RÉALISATION », titres de rubriques.
- Le mode sombre passe le contrôle.

**A2. Pastilles illisibles.**
- Texte blanc sur orange (« Retour », « À faire ») : **2,1:1**.
- Texte blanc sur vert (« Fait », « Aujourd'hui ») : **3,3:1**.

**A3. Très petits caractères.** Les sur-titres sont à 11 px, et certains éléments descendent à 9 px (`.eyebrow`, minuteur de récupération, frise de la semaine). Le minimum confortable sur téléphone est de 12 à 13 px.

**A4. Lecteur d'écran.**
- Les échelles du retour (1 à 10, 1 à 5) et les boutons Oui/Non n'annoncent ni la question posée ni l'état sélectionné (pas d'`aria-pressed`).
- Une personne malvoyante entend « 1, 2, 3… » sans contexte.

## 4. Retours des athlètes et sécurité

**Ce qui est solide** (vérifié dans la base et par les tests automatiques) :
- un athlète ne voit que **ses** retours, messages, résultats et check-ins ; jamais ceux des autres ;
- seuls les entraîneurs du club les lisent ; les notes privées du coach restent invisibles pour les athlètes ;
- un retour n'est possible que pour une séance qui le concerne, le jour même ou après ;
- les notifications ne contiennent aucun texte ;
- depuis le script 4, l'envoi de messages par les athlètes fonctionne. Avant, il était bloqué par la base.

**R1. Qui lit mon retour ?** Le formulaire demande une douleur et un commentaire, sans dire qui les lira. Recommandation : ajouter « Visible seulement par tes coachs », ce qui encourage la franchise.

**R2. Retour perdu hors réseau.** Sur un stade sans réseau, l'envoi échoue avec un message d'erreur, et la saisie ou les séries notées sont perdues si l'app se ferme. Recommandation : garder un brouillon sur l'appareil et le renvoyer automatiquement.

**R3. Nom du coach dans les messages.** Le nom affiché est tiré du début de l'adresse email : un coach `wza@…` apparaît « Wza ». Recommandation : utiliser le prénom du coach.

## 5. Cohérence et facilité d'utilisation (coach)

**C1. Menu chargé.** 13 entrées sur iPad : Aujourd'hui, Planning, Athlètes, Messages, Séances, Saison, Assistant IA, Sources de l'IA, Temps cibles, Compétitions, Tests, Conseils, Réglages. Recommandation : regrouper (par exemple Planning, Séances, Athlètes, Messages, puis « Plus »).

**C2. Deux « Sources ».** « Sources de l'IA » (publications scientifiques) et « Sources importées » (fichiers Word et Excel) prêtent à confusion. Recommandation : renommer la première en « Références de l'IA ».

**C3. Deux chemins d'import.** « Importer des séances » (Séances, Planning) et « Temps cibles → Importer », avec des formats différents. Recommandation : un seul bouton « Importer », qui reconnaît le type de fichier.

**C4. Ancienne version encore accessible.** Un raccourci ou un lien d'aperçu Cloudflare peut afficher une version figée (cas constaté le 29 novembre : écrans « Cockpit » d'octobre). Recommandation : une seule adresse (`fsg-bernex-athle.pages.dev`), à donner aux athlètes et aux coachs, et désactiver l'ancien site de test s'il existe encore.

**C5. Connexion iPhone/iPad.** L'app installée sur l'écran d'accueil ne partage pas la connexion de Safari : c'est une règle d'Apple. Un lien reçu par email s'ouvre dans Safari. À expliquer dans l'app, et l'écran « Nouveau mot de passe » est maintenant disponible.

## 6. Fiabilité

- 188 tests automatiques, plus les vérifications des règles d'accès de la base (installation neuve et base existante).
- Lecture paginée, donc plus de données perdues au-delà de 1000 lignes.
- Points à surveiller :
  - pas de suivi des erreurs en production (une panne côté athlète passe inaperçue) ;
  - l'app recharge toutes les données à chaque retour au premier plan, ce qui peut ralentir sur téléphone en fin de saison ;
  - l'enregistrement des fichiers d'origine dans le stockage Supabase reste à confirmer au premier import réel.

## 7. Plan d'action proposé

| Priorité | Action | Effet |
|---|---|---|
| 1 | Régler l'ouverture des séances (Réglages), ou afficher titre, type et note à l'avance | Les athlètes voient leur programme |
| 1 | Mode lecture de la séance (liste compacte par partie), saisie seulement où elle sert | Séance lisible d'un coup d'œil |
| 1 | Contrastes, pastilles et tailles de texte conformes WCAG AA | Lisible par tous, en plein soleil aussi |
| 2 | Consignes en clair (« 3 fois 150 m à 90 % · récupération 6 min »), sans jargon côté athlète | Compréhensible à 15 ans |
| 2 | « Visible seulement par tes coachs » sur le retour ; brouillon conservé hors réseau | Retours francs et jamais perdus |
| 2 | Échelles et boutons annoncés correctement par le lecteur d'écran | Accessible aux malvoyants |
| 3 | Menu regroupé, « Références de l'IA », un seul bouton Importer | Plus simple pour les coachs |
| 3 | Prénom du coach dans les messages ; aperçu de l'accueil sur le corps de séance | Finitions |

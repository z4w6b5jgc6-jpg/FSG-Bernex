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

## 8. Suivi des corrections (29 novembre 2026)

Toutes les actions du plan sont faites. Côté base : script **6** (`supabase/migration-usage-2026.sql`, repris dans `schema.sql`).

| Point | Correction | Mesure après correction |
|---|---|---|
| V1 Visibilité | Titre, type et durée de chaque séance visibles par l'athlète avant l'ouverture (fonction `my_session_previews`). Le détail et la note restent soumis à la règle du groupe (Réglages). | Liste « Mes séances » et accueil avec les vrais titres |
| V2 Aperçu de l'accueil | Montre le corps de séance (pas l'échauffement), avec le type, la durée et « + N autres exercices ». | — |
| V3 Athlète sans groupe | Message « Ton coach doit encore te placer dans un groupe ». | — |
| L1 Lisibilité | Onglet **Programme** par défaut : une liste par partie numérotée, en grand. Onglet **Noter mes séries** : seulement les exercices où noter a un sens (échauffement, footing et étirements masqués, avec « Tout afficher »), et « Dernière fois » affiché seulement s'il existe. | Page séance : **7 665 → 3 164 px** (avec le formulaire de retour), **64 → 2 champs** à l'ouverture |
| L2 Consignes en clair | « 3 fois 150 m à 90 % · récupération 6 min », « 4 séries de 6 répétitions à 40 kg » (`lib/plainText.ts`). | Tests automatiques |
| L3 Jargon | « Charge … UA » masqué côté athlète ; « Difficulté » au lieu d'« Effort » ; explication de la VMA sous les allures personnelles. | — |
| A1 à A3 Contraste et taille | Gris du texte à 5,4:1 ; pastilles à au moins 5:1 ; vert du club assombri ; plus aucun texte sous 11 px (12 px sur le parcours athlète) ; couleurs choisies par l'athlète ajustées automatiquement pour rester lisibles, en mode clair et sombre. | axe-core WCAG 2 AA : **0 erreur** sur accueil, séances, séance, onglet de saisie, en clair et en sombre, même avec la couleur jaune |
| A4 Lecteur d'écran | Échelles annoncées avec leur question et la valeur choisie (`radiogroup`), boutons Oui/Non et récupération avec leur état. | — |
| R1 Confidentialité | « 🔒 Ton retour est visible seulement par tes coachs » en tête du formulaire. | — |
| R2 Hors réseau | Brouillon du retour et des séries gardé sur l'appareil ; renvoi automatique du retour au retour du réseau ; message clair. | — |
| R3 Nom du coach | Champ « Mon prénom, affiché aux athlètes » dans Réglages ; utilisé par la base pour signer les messages. | Test de base |
| C1 Menu | 13 → **8** entrées sur iPad (Aujourd'hui, Planning, Athlètes, Messages, Séances, Saison, Tests, Plus). | — |
| C2 Deux « Sources » | « Références de l'IA » (publications) et « Sources importées » (fichiers), toutes deux dans « Plus ». | — |
| C3 Import | « Importer des séances » reconnaît un plan à temps cibles et renvoie vers Temps cibles ; lien inverse depuis Temps cibles. | — |
| C4 Ancienne version | Hors code : utiliser uniquement `fsg-bernex-athle.pages.dev`. | — |
| C5 Connexion iPhone/iPad | Écran « Nouveau mot de passe » et explication Safari / app installée (pull request #4). | — |
| Fiabilité | 191 tests, plus 79 et 85 vérifications de base. Suivi des erreurs en production : non mis en place (demande un service externe). | — |

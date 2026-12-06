"""Commande Django idempotente pour initialiser les données de démonstration de Le Méridien."""
from datetime import timedelta
import secrets

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

from apps.accounts.models import Favorite, ReaderPreference, ReadingHistory, User, UserRole
from apps.business.models import (
    ActivityLog,
    AdCampaign,
    Advertiser,
    DailyAnalyticsSnapshot,
    EditorialTask,
    JobOpening,
    KeyFigure,
    SiteSettings,
    SubscriptionPlan,
)
from apps.community.models import (
    Comment,
    EventItem,
    GalleryPhoto,
    NewsletterCampaign,
    NewsletterSubscriber,
    NewsletterTopic,
    PhotoGallery,
    PodcastItem,
    Poll,
    PollOption,
    VideoItem,
)
from apps.editorial.models import (
    Article,
    ArticleRevision,
    AuthorProfile,
    Category,
    Dossier,
    FrontPageConfig,
    InternalNote,
    LiveBlog,
    LiveBlogUpdate,
    MediaAsset,
    Subtopic,
    Tag,
)

IMAGES = {
    "sommet": "/src/assets/images/hero_sommet_europeen_1795216596870.jpg",
    "economie": "/src/assets/images/article_economie_energie_1795216596969.jpg",
    "politique": "/src/assets/images/article_politique_paris_1795216596402.jpg",
    "sciences": "/src/assets/images/article_sciences_labo_1795216597012.jpg",
    "culture": "/src/assets/images/article_culture_musee_1795216597449.jpg",
    "societe": "/src/assets/images/article_societe_ville_1795216596993.jpg",
    "planete": "/src/assets/images/article_climat_glacier_1795216596653.jpg",
    "sport": "/src/assets/images/article_sport_stade_1795216597054.jpg",
}


class Command(BaseCommand):
    help = "Peuple la base de données avec les 42 articles, 8 journalistes, dossiers, médias et 9 comptes de rôles."

    @transaction.atomic
    def handle(self, *args, **options):
        now = timezone.now()
        today = timezone.localdate()

        def hours_ago(h: int):
            return now - timedelta(hours=h)

        def mins_ago(m: int):
            return now - timedelta(minutes=m)

        def hours_ahead(h: int):
            return now + timedelta(hours=h)

        # 1. Comptes utilisateurs pour les 9 rôles (mots de passe générés dynamiquement)
        role_specs = [
            ("admin@lemeridien.demo", "Claire Moreau-Admin", UserRole.ADMINISTRATEUR, True, True),
            ("redacchef@lemeridien.demo", "Camille Desrosiers", UserRole.REDACTEUR_EN_CHEF, True, False),
            ("editeur@lemeridien.demo", "Hélène Chavanne", UserRole.EDITEUR, False, False),
            ("journaliste@lemeridien.demo", "Mathieu Lefort", UserRole.JOURNALISTE, False, False),
            ("correspondant@lemeridien.demo", "Aminata Kouyaté", UserRole.CORRESPONDANT, False, False),
            ("photographe@lemeridien.demo", "Lucas Varenne", UserRole.PHOTOGRAPHE, False, False),
            ("moderateur@lemeridien.demo", "Nadia Bencherif", UserRole.MODERATEUR, False, False),
            ("pub@lemeridien.demo", "Marc-Antoine Régie", UserRole.RESPONSABLE_PUB, False, False),
            ("lectrice@lemeridien.demo", "Claire-Marie Laurent", UserRole.LECTEUR, False, False),
        ]

        generated_credentials = []
        created_users = {}
        for email, full_name, role, is_staff, is_super in role_specs:
            user = User.objects.filter(email=email).first()
            if user is None:
                pwd = secrets.token_urlsafe(14)
                user = User.objects.create_user(
                    email=email,
                    password=pwd,
                    full_name=full_name,
                    role=role,
                    is_staff=is_staff,
                    is_superuser=is_super,
                    email_verified=True,
                )
                ReaderPreference.objects.get_or_create(
                    user=user, defaults={"interests": ["politique", "economie", "sciences"]}
                )
                generated_credentials.append((role, email, pwd))
            created_users[email] = user

        # 2. Rubriques & Sous-rubriques
        categories_data = [
            ("politique", "Politique", "Institutions, débats parlementaires, politiques publiques et dynamiques électorales en France et en Europe.", "#102A43", ["Parlement", "Réformes", "Collectivités", "Élections", "Diplomatie"]),
            ("economie", "Économie", "Macroéconomie, industrie, transition énergétique, finances publiques et mutations du travail.", "#1E3A5F", ["Industrie", "Énergie", "Finances publiques", "Emploi", "Commerce"]),
            ("monde", "Monde", "Correspondances internationales, géopolitique, Afrique francophone, Caraïbes, Amériques et Asie.", "#0F4C5C", ["Europe", "Afrique", "Caraïbes", "Amériques", "Asie"]),
            ("societe", "Société", "Éducation, justice, urbanisme, santé publique et transformations du quotidien.", "#7C2D12", ["Éducation", "Santé", "Justice", "Logement", "Mobilités"]),
            ("culture", "Culture", "Littérature, cinéma, arts visuels, spectacle vivant, architecture et débats d’idées.", "#78350F", ["Cinéma", "Livres", "Expositions", "Musique", "Architecture"]),
            ("sciences", "Sciences", "Recherche fondamentale, physique quantique, spatial, médecine et régulation numérique.", "#1E40AF", ["Recherche", "Espace", "Numérique", "Médecine", "Éthique"]),
            ("planete", "Planète", "Climat, biodiversité, ressource en eau, agriculture durable et adaptation des territoires.", "#14532D", ["Climat", "Biodiversité", "Océans", "Agriculture", "Eau"]),
            ("sport", "Sport", "Grands rendez-vous sportifs, économie du sport, athlétisme, football et récits olympiques.", "#9A3412", ["Athlétisme", "Football", "Cyclisme", "Économie du sport", "Jeux"]),
        ]
        cats = {}
        for idx, (slug, name, desc, color, subs) in enumerate(categories_data):
            cat, _ = Category.objects.update_or_create(
                slug=slug,
                defaults={"name": name, "description": desc, "accent_color": color, "display_order": idx},
            )
            cats[slug] = cat
            for sub in subs:
                Subtopic.objects.get_or_create(category=cat, slug=slugify(sub), defaults={"name": sub})

        # 3. 8 Journalistes
        journalists_data = [
            ("j-1", "Camille Desrosiers", "Grand reporter — Politique & Institutions", "Spécialiste des réformes parlementaires et des collectivités territoriales depuis douze ans. Ancienne correspondante à Bruxelles.", "CD", "#102A43", "politique", "c.desrosiers@lemeridien.demo", "Paris", "redacchef@lemeridien.demo"),
            ("j-2", "Mathieu Lefort", "Chef du service Économie & Industrie", "Couvre la souveraineté industrielle, les réseaux électriques européens et la politique monétaire.", "ML", "#1E3A5F", "economie", "m.lefort@lemeridien.demo", "Lyon", "journaliste@lemeridien.demo"),
            ("j-3", "Aminata Kouyaté", "Correspondante internationale — Monde", "En poste entre Dakar, Port-au-Prince et Genève, elle suit les coopérations régionales et les accords multilatéraux.", "AK", "#0F4C5C", "monde", "a.kouyate@lemeridien.demo", "Genève", "correspondant@lemeridien.demo"),
            ("j-4", "Julien Mercier-Valois", "Journaliste Société & Villes", "S’intéresse aux politiques du logement, aux mobilités urbaines et aux transformations du service public.", "JM", "#7C2D12", "societe", "j.mercier@lemeridien.demo", "Nantes", None),
            ("j-5", "Hélène Chavanne", "Critique & Rédactrice Culture", "Chroniqueuse arts visuels, architecture et cinéma d’auteur. Suit les grands chantiers muséaux francophones.", "HC", "#78350F", "culture", "h.chavanne@lemeridien.demo", "Paris", "editeur@lemeridien.demo"),
            ("j-6", "Bastien Delmas", "Rédacteur Sciences & Numérique", "Docteur en physique appliquée reconverti dans le journalisme scientifique et la vérification des données.", "BD", "#1E40AF", "sciences", "b.delmas@lemeridien.demo", "Grenoble", None),
            ("j-7", "Solène Béranger", "Journaliste Environnement & Climat", "Enquête sur la gestion de l’eau, le retrait des glaciers alpins et la transition agricole européenne.", "SB", "#14532D", "planete", "s.beranger@lemeridien.demo", "Chambéry", None),
            ("j-8", "Karim Benali", "Rédacteur Sport & Grands Récits", "Suit l’athlétisme, les compétitions continentales et les enjeux économiques du mouvement sportif.", "KB", "#9A3412", "sport", "k.benali@lemeridien.demo", "Marseille", None),
        ]
        authors = {}
        for aid, name, role_title, bio, initials, bg, beat, email, loc, user_email in journalists_data:
            obj, _ = AuthorProfile.objects.update_or_create(
                id=aid,
                defaults={
                    "name": name,
                    "role_title": role_title,
                    "bio": bio,
                    "initials": initials,
                    "avatar_bg": bg,
                    "beat": cats[beat],
                    "email": email,
                    "location": loc,
                    "user": created_users.get(user_email) if user_email else None,
                },
            )
            authors[aid] = obj

        # 4. 3 Dossiers spéciaux
        dossiers_data = [
            ("dos-1", "nouvelle-carte-energetique-europeenne", "La nouvelle carte énergétique européenne", "Interconnexions, ports offshore et souveraineté industrielle", "Pendant six mois, la rédaction économique et politique du Méridien a suivi les négociations autour des réseaux électriques transfrontaliers et de la reconversion des façades maritimes.", IMAGES["economie"], "economie"),
            ("dos-2", "sciences-souvrainete-recherche-europe", "Laboratoires : la bataille de la souveraineté scientifique", "Calcul photonique, satellites civils et modèles linguistiques ouverts", "Reportages dans les centres de recherche publics qui tentent de bâtir une autonomie technologique durable sans céder aux effets de mode.", IMAGES["sciences"], "sciences"),
            ("dos-3", "eau-climat-adaptation-territoires", "L’eau en 2050 : comment nos territoires s’adaptent", "Glaciers alpins, haies bocagères et réserves côtières", "Une série d’enquêtes de terrain sur les solutions concrètes déjà mises en œuvre par les collectivités, les agriculteurs et les pêcheurs.", IMAGES["planete"], "planete"),
        ]
        dossiers = {}
        for did, slug, title, sub, desc, cover, cat_slug in dossiers_data:
            d, _ = Dossier.objects.update_or_create(
                id=did,
                defaults={"slug": slug, "title": title, "subtitle": sub, "description": desc, "cover_image": cover, "category": cats[cat_slug]},
            )
            dossiers[did] = d

        # 5. 42 Articles
        articles_spec = [
            {
                "key": "art-1",
                "slug": "sommet-strasbourg-pacte-electrique-europeen-2035",
                "kicker": "Grand format · Diplomatie & Énergie",
                "title": "À Strasbourg, un compromis inédit redessine la carte électrique européenne jusqu’en 2035",
                "deck": "Après quatorze heures de négociations à huis clos, vingt-sept délégations ont validé un fonds d’interconnexion de 68 milliards d’euros. Décryptage des équilibres industriels et des concessions politiques qui ont permis l’accord.",
                "cat": "politique", "sub": "Diplomatie", "badge": "Exclusif", "status": "publie",
                "author": "j-1", "co_author": "j-2", "pub": mins_ago(14), "read_time": 7,
                "img": IMAGES["sommet"], "cap": "Les délégations réunies dans la grande salle plénière à l’issue de l’accord-cadre sur les réseaux électriques.", "cred": "Lucas Varenne / Le Méridien",
                "tags": ["Europe", "Énergie", "Strasbourg", "Industrie", "Budget"],
                "featured": True, "urgent": True, "dont_miss": True, "views": 48920, "comp": 84, "dossier": "dos-1",
                "seo_title": "Accord de Strasbourg : la nouvelle carte électrique européenne pour 2035",
                "seo_desc": "Analyse complète du fonds d’interconnexion de 68 milliards d’euros adopté à Strasbourg.",
                "seo_kw": "pacte électrique européen",
                "blocks": [
                    {"id": "b-1", "type": "paragraph", "text": "Il était près de cinq heures du matin lorsque les portes de la salle plénière de Strasbourg se sont rouvertes sur un texte encore tiède d’annotations manuscrites. Pendant toute la nuit, les ministres de l’Énergie et des Finances ont arbitré l’une des réformes les plus structurantes de la décennie : le partage du financement des lignes à haute tension transfrontalières. Jusqu’ici, chaque État membre finançait ses raccordements en fonction de ses priorités nationales, créant de véritables goulets d’étranglement entre la péninsule Ibérique, le bassin rhénan et la mer du Nord."},
                    {"id": "b-2", "type": "subheading", "text": "Un mécanisme de solidarité technique plutôt qu’une taxe nouvelle"},
                    {"id": "b-3", "type": "paragraph", "text": "Pour lever les réserves des pays du Nord, inquiets d’une mutualisation incontrôlée de la dette, la présidence tournante a imaginé un véhicule financier adossé aux recettes des enchères carbone. « Nous ne créons pas d’impôt supplémentaire ; nous réorientons les marges de congestion vers les maillons manquants du réseau », a expliqué devant la presse Claire Vasseur, rapporteure générale du comité technique de l’Observatoire Européen de l’Énergie. Ce montage permet d’engager 68 milliards d’euros sur neuf ans, dont près de la moitié consacrée aux câbles sous-marins et au stockage par pompage-turbinage."},
                    {"id": "b-4", "type": "quote", "text": "Sans câbles capables d’acheminer l’électricité produite au large des côtes atlantiques vers les bassins industriels continentaux, chaque mégawatt supplémentaire reste bloqué au port.", "attribution": "Claire Vasseur, rapporteure du comité technique"},
                    {"id": "b-5", "type": "chart", "title": "Capacités d’interconnexion prévues (en gigawatts)", "subtitle": "Projection de l’Observatoire Européen de l’Énergie (horizon 2026–2035)", "unit": "GW", "data": [{"label": "2026", "value": 84, "secondary": 72}, {"label": "2028", "value": 106, "secondary": 89}, {"label": "2030", "value": 138, "secondary": 112}, {"label": "2032", "value": 164, "secondary": 135}, {"label": "2035", "value": 198, "secondary": 158}]},
                    {"id": "b-6", "type": "subheading", "text": "Les contreparties obtenues par les régions industrielles"},
                    {"id": "b-7", "type": "paragraph", "text": "En échange de leur feu vert, les délégations d’Europe centrale ont obtenu une clause de sauvegarde tarifaire pour les sites électro-intensifs — aciéries, verreries et usines de composants — durant la phase de construction des ouvrages. Les opérateurs de transport devront également publier chaque semestre un indice public de disponibilité des lignes, afin d’éviter que les retards administratifs locaux ne ralentissent les chantiers jugés prioritaires."},
                    {"id": "b-8", "type": "readAlso", "articleSlug": "reseaux-offshore-mer-du-nord-investissement-portuaire", "label": "En mer du Nord, les ports se transforment en bases arrière de l’éolien lourd"},
                    {"id": "b-9", "type": "table", "caption": "Répartition indicative des 68 milliards d’euros du Pacte électrique", "headers": ["Volet d’investissement", "Enveloppe", "Part du fonds", "Échéance clé"], "rows": [["Interconnexions sous-marines", "26,5 MdHTG", "39 %", "2031"], ["Renforcement haute tension terrestre", "21,0 MdHTG", "31 %", "2033"], ["Stations de stockage hydraulique", "13,5 MdHTG", "20 %", "2034"], ["Pilotage numérique & cybersécurité", "7,0 MdHTG", "10 %", "2029"]]},
                    {"id": "b-10", "type": "callout", "title": "Ce que cela change pour la facture des ménages", "text": "Selon les simulations publiées en annexe du texte, la baisse des épisodes de prix négatifs et la limitation des pics hivernaux pourraient réduire la volatilité des tarifs réglementés de 14 % à 18 % à l’horizon 2032."},
                    {"id": "b-11", "type": "paragraph", "text": "Reste désormais l’épreuve de la ratification parlementaire nationale dans plusieurs capitales dès le printemps. À Paris comme à Berlin, les commissions des affaires économiques préparent déjà des auditions publiques sur la localisation des postes de transformation. Mais pour les acteurs de la filière, le signal envoyé cette nuit à Strasbourg change immédiatement la donne : les carnets de commandes des câbliers européens affichent déjà complet pour les quatre prochaines années."},
                ],
                "revisions": [(1, "Camille Desrosiers", "Version initiale remise au desk"), (2, "Mathieu Lefort", "Ajout du tableau comparatif des capacités")],
                "notes": [("Mathieu Lefort", "Économie", "Chiffres de l’Observatoire Européen vérifiés avec la source technique à Bruxelles.")],
            },
            {
                "key": "art-2", "slug": "budget-collectivites-locales-arbitrages-2027",
                "kicker": "Institutions · Finances locales",
                "title": "Collectivités : comment l’État tente de rééquilibrer les dotations sans braquer les maires",
                "deck": "Avant l’ouverture des débats au Sénat, un groupe de travail propose de réviser les critères de péréquation pour les communes rurales et périurbaines en croissance démographique.",
                "cat": "politique", "sub": "Collectivités", "badge": "Analyse", "status": "publie",
                "author": "j-1", "pub": mins_ago(48), "read_time": 5,
                "img": IMAGES["politique"], "cap": "À l’approche de la session parlementaire, les associations d’élus locaux multiplient les consultations à Paris.", "cred": "Lucas Varenne / Le Méridien",
                "tags": ["Collectivités", "Budget", "Maires", "Péréquation"],
                "premium": True, "sub_featured": True, "dont_miss": True, "views": 24310, "comp": 79,
                "blocks": [
                    {"id": "b-20", "type": "paragraph", "text": "Chaque automne, la répartition de la dotation globale de fonctionnement cristallise les tensions entre Bercy et les élus locaux. Cette année, la mission transpartisane présidée par le sénateur fictif Henri Delacroix remet sur la table une réforme que beaucoup jugeaient impossible : recalibrer l’indice de richesse fiscale en intégrant le coût réel du foncier et le vieillissement des équipements scolaires."},
                    {"id": "b-21", "type": "subheading", "text": "Des écarts devenus difficiles à justifier entre bassins de vie"},
                    {"id": "b-22", "type": "paragraph", "text": "Dans plusieurs départements de l’Ouest et du Sud-Ouest, des communes ayant gagné 25 % d’habitants en dix ans continuent de percevoir des dotations calculées sur des recensements anciens. À l’inverse, certaines villes centres supportent seules des charges de transport et de médiathèque utilisées par toute une couronne périurbaine."},
                    {"id": "b-23", "type": "quote", "text": "On ne peut plus gérer des écoles, des crèches et des réseaux d’eau de 2026 avec une grille comptable pensée au début des années 1990.", "attribution": "Henri Delacroix, président de la mission sénatoriale"},
                    {"id": "b-24", "type": "paragraph", "text": "Le compromis envisagé prévoit un lissage sur cinq ans afin qu’aucune commune ne perde plus de 1,5 % de ses ressources annuelles lors de la bascule. Les associations de maires ruraux saluent la méthode, mais réclament une garantie écrite dans la loi de finances avant la fin du mois."},
                ],
            },
            {
                "key": "art-3", "slug": "reseaux-offshore-mer-du-nord-investissement-portuaire",
                "kicker": "Industrie · Transition maritime",
                "title": "En mer du Nord, les ports se transforment en bases arrière de l’éolien lourd",
                "deck": "Grues géantes, quais renforcés et chantiers de maintenance autonome : cinq ports de la façade Manche-Mer du Nord investissent 4,2 milliards d’euros pour capter la filière offshore.",
                "cat": "economie", "sub": "Énergie", "badge": "Enquête", "status": "publie",
                "author": "j-2", "pub": hours_ago(2), "read_time": 6,
                "img": IMAGES["economie"], "cap": "Les terminaux portuaires réaménagent leurs darses pour accueillir des pales de plus de cent mètres.", "cred": "Nadia Salhi / Le Méridien",
                "tags": ["Ports", "Éolien", "Industrie", "Énergie", "Emploi"],
                "sub_featured": True, "views": 19840, "comp": 76, "dossier": "dos-1",
                "blocks": [
                    {"id": "b-30", "type": "paragraph", "text": "À l’aube, la brume peine à masquer la silhouette des grues portuaires qui dominent le quai Est. Ici, là où transitaient autrefois des cargaisons de charbon et de vrac agricole, s’alignent désormais des mâts d’acier blanc hauts comme des immeubles de trente étages. La mutation est physique avant d’être financière : pour supporter des turbines de 18 mégawatts, il a fallu couler des dalles de béton capables d’encaisser quarante tonnes au mètre carré."},
                    {"id": "b-31", "type": "subheading", "text": "Une bataille logistique à l’échelle du continent"},
                    {"id": "b-32", "type": "paragraph", "text": "Selon une étude de l’Institut Maritime Atlantique, la pénurie de navires poseurs spécialisés constitue le principal goulot d’étranglement jusqu’en 2029. Les autorités portuaires qui disposent de tirants d’eau profonds et d’un accès ferroviaire direct attirent l’essentiel des assembliers. Plus de 3 400 emplois industriels qualifiés — soudeurs, techniciens haute tension, pilotes de drones sous-marins — ont été créés sur la façade en vingt-quatre mois."},
                    {"id": "b-33", "type": "list", "title": "Les trois facteurs décisifs pour les armateurs", "items": ["Profondeur de chenal supérieure à 14 mètres à marée basse", "Disponibilité immédiate de 40 hectares de stockage bord à quai", "Centres de formation technique certifiés à moins de trente minutes"]},
                ],
            },
            {
                "key": "art-4", "slug": "quantique-grenoble-processeur-photonique-erreur-reduite",
                "kicker": "Recherche · Physique appliquée",
                "title": "À Grenoble, une percée sur la correction d’erreur relance la course au calcul photonique",
                "deck": "Une équipe franco-suisse publie des résultats prometteurs sur la stabilité de qubits lumineux à température ambiante, réduisant de moitié le coût énergétique du refroidissement.",
                "cat": "sciences", "sub": "Recherche", "badge": "Exclusif", "status": "publie",
                "author": "j-6", "pub": hours_ago(3), "read_time": 6,
                "img": IMAGES["sciences"], "cap": "Le banc optique du Centre Alpin de Photonique où les impulsions laser sont guidées sur silicium.", "cred": "Clara Moreau / Le Méridien",
                "tags": ["Quantique", "Sciences", "Grenoble", "Innovation"],
                "premium": True, "sub_featured": True, "dont_miss": True, "views": 31200, "comp": 82, "dossier": "dos-2",
                "blocks": [
                    {"id": "b-40", "type": "paragraph", "text": "Dans la salle blanche du Centre Alpin de Photonique, aucun cryostat monumental n’occupe le centre de la pièce. Seule une table optique en acier percée d’orifices millimétrés accueille un faisceau infrarouge imperceptible à l’œil nu. C’est pourtant là que le physicien Samuel Garnier et ses collègues viennent de franchir un palier attendu depuis cinq ans : maintenir la cohérence d’une porte logique sur puce de nitrure de silicium avec un taux d’erreur divisé par trois."},
                    {"id": "b-41", "type": "subheading", "text": "Des accélérateurs intégrables aux centres de calcul"},
                    {"id": "b-42", "type": "paragraph", "text": "Là où les architectures supraconductrices exigent un refroidissement proche du zéro absolu, l’approche photonique fonctionne dans des baies standards, ouvrant la voie à des accélérateurs hybrides intégrables directement dans les centres de calcul européens. Les applications à court terme visent la simulation moléculaire pour les batteries solides et l’optimisation des réseaux logistiques."},
                ],
            },
            {
                "key": "art-5", "slug": "mobilites-douces-centres-villes-bilan-cinq-ans",
                "kicker": "Urbanisme · Mobilités",
                "title": "Vélo, tramway, piétonnisation : cinq ans après, ce que les centres-villes ont vraiment gagné",
                "deck": "Une enquête comparative dans douze métropoles montre une hausse de la fréquentation commerçante sur les axes apaisés, mais révèle de fortes disparités avec les couronnes périphériques.",
                "cat": "societe", "sub": "Mobilités", "badge": "Enquête", "status": "publie",
                "author": "j-4", "pub": hours_ago(4), "read_time": 7,
                "img": IMAGES["societe"], "cap": "À l’heure de pointe du soir, les pistes sécurisées absorbent une part croissante des trajets domicile-travail.", "cred": "Nadia Salhi / Le Méridien",
                "tags": ["Villes", "Vélo", "Urbanisme", "Transports"],
                "dont_miss": True, "views": 27450, "comp": 77,
                "blocks": [
                    {"id": "b-50", "type": "paragraph", "text": "Le débat semblait figé entre partisans de la ville apaisée et défenseurs de l’accessibilité automobile. Cinq ans après le déploiement massif des plans de circulation dans douze grandes agglomérations françaises et belges, les données de terrain livrent un constat plus nuancé que les slogans de campagne."},
                    {"id": "b-51", "type": "paragraph", "text": "Dans les cœurs urbains desservis par des transports en site propre, le chiffre d’affaires des commerces de proximité a progressé de 9,4 % en moyenne depuis 2022, porté par les achats fréquents des piétons et cyclistes. En revanche, les travailleurs habitant à plus de vingt kilomètres des gares périurbaines dénoncent des temps de correspondance trop longs et réclament des parkings-relais gratuits mieux connectés."},
                ],
            },
            {
                "key": "art-6", "slug": "retrospective-matiere-silence-art-contemporain-paris",
                "kicker": "Exposition · Arts visuels",
                "title": "« Matière et Silence » : la sculpture monumentale retrouve le goût de l’épure",
                "deck": "Avec quarante œuvres taillées dans le calcaire, le basalte et le bois brûlé, la grande exposition d’automne réhabilite le geste lent face à la saturation numérique.",
                "cat": "culture", "sub": "Expositions", "badge": None, "status": "publie",
                "author": "j-5", "pub": hours_ago(5), "read_time": 5,
                "img": IMAGES["culture"], "cap": "Sous la verrière du Pavillon Nord, le dialogue entre pierre brute et lumière zénithale.", "cred": "Olivier Tardieu / Le Méridien",
                "tags": ["Exposition", "Sculpture", "Architecture", "Culture"],
                "views": 14600, "comp": 80,
                "blocks": [{"id": "b-60", "type": "paragraph", "text": "On entre dans la nef comme on pénètre dans une carrière silencieuse. Point de cartels lumineux ni d’écrans interactifs : la commissaire Mireille Aubert a choisi de laisser la lumière naturelle du matin sculpter les arêtes de quarante blocs monumentaux venus de carrières du Jura, du Portugal et du Sénégal."}],
            },
            {
                "key": "art-7", "slug": "alpes-fonte-glaciers-gestion-ressource-eau-2050",
                "kicker": "Climat · Hydrologie",
                "title": "Dans les Alpes, le retrait accéléré des glaciers oblige les vallées à repenser le partage de l’eau",
                "deck": "Agriculture, hydroélectricité et enneigement artificiel se disputent déjà les débits estivaux. Reportage auprès des comités de bassin qui préparent la sobriété hydrique.",
                "cat": "planete", "sub": "Eau", "badge": "Enquête", "status": "publie",
                "author": "j-7", "pub": hours_ago(6), "read_time": 8,
                "img": IMAGES["planete"], "cap": "Les torrents glaciaires connaissent des pics de fonte précoces dès la fin du printemps.", "cred": "Solène Béranger / Le Méridien",
                "tags": ["Glaciers", "Eau", "Alpes", "Climat"],
                "premium": True, "dont_miss": True, "views": 35800, "comp": 86, "dossier": "dos-3",
                "blocks": [
                    {"id": "b-70", "type": "paragraph", "text": "À 2 400 mètres d’altitude, la langue glaciaire qui descendait jadis jusqu’au pont de pierre a reculé de quatre cents mètres en quinze ans. Les hydrologues qui relèvent les sondes chaque mardi le savent : le véritable choc ne viendra pas d’un assèchement brutal en hiver, mais de l’effondrement des réserves estivales entre juillet et septembre."},
                    {"id": "b-71", "type": "subheading", "text": "Des comités de bassin en première ligne"},
                    {"id": "b-72", "type": "paragraph", "text": "Dans trois vallées pilotes de Savoie et du Valais, élus, éleveurs et exploitants de centrales hydroélectriques négocient désormais chaque printemps un tableau de priorité des prélèvements."},
                ],
            },
            {
                "key": "art-8", "slug": "athletisme-preparation-championnats-europe-stade",
                "kicker": "Athlétisme · Enjeux",
                "title": "Sous les projecteurs d’automne, la nouvelle génération de l’athlétisme rebat les cartes",
                "deck": "Méthodes d’entraînement inspirées des sciences du mouvement, calendrier allégé et contrats fédéraux réformés : immersion avec les espoirs du sprint et du demi-fond.",
                "cat": "sport", "sub": "Athlétisme", "badge": None, "status": "publie",
                "author": "j-8", "pub": hours_ago(7), "read_time": 4,
                "img": IMAGES["sport"], "cap": "Séance chronométrée de fin d’après-midi avant la tournée hivernale en salle.", "cred": "Karim Benali / Le Méridien",
                "tags": ["Athlétisme", "Sport", "Entraînement"],
                "views": 11200, "comp": 72,
                "blocks": [{"id": "b-80", "type": "paragraph", "text": "Il est 17 h 30 lorsque les ombres des tribunes s’étirent sur la piste rouge. Sur la ligne droite opposée, les capteurs optiques enregistrent au millième de seconde la pose de pied des sprinteurs. En quatre ans, la préparation athlétique a changé d’ère, privilégiant la qualité nerveuse à l’accumulation kilométrique."}],
            },
            {
                "key": "art-9", "slug": "caraibes-corridor-maritime-securite-alimentaire-regional",
                "kicker": "Géopolitique · Caraïbes",
                "title": "Dans la Caraïbe, un corridor maritime régional pour réduire la dépendance aux importations lointaines",
                "deck": "Six États insulaires lancent une flotte de cabotage frigorifique destinée à relier directement les coopératives agricoles aux ports de distribution.",
                "cat": "monde", "sub": "Caraïbes", "badge": "Analyse", "status": "publie",
                "author": "j-3", "pub": hours_ago(8), "read_time": 5,
                "img": IMAGES["economie"], "cap": "Les infrastructures portuaires régionales cherchent à fluidifier les échanges inter-îles.", "cred": "Nadia Salhi / Le Méridien",
                "tags": ["Caraïbes", "Commerce", "Agriculture", "Ports"],
                "views": 16420, "comp": 75,
                "blocks": [{"id": "b-90", "type": "paragraph", "text": "Paradoxe historique de l’espace caribéen : il coûte souvent plus cher d’expédier un conteneur de produits frais entre deux îles distantes de trois cents kilomètres que de le faire venir de Floride ou d’Europe. Le projet de cabotage commun dévoilé cette semaine à Fort-de-France veut briser cet isolement logistique."}],
            },
            {
                "key": "art-10", "slug": "afrique-ouest-monnaie-paiements-instantanes-transfrontaliers",
                "kicker": "Monde · Économie numérique",
                "title": "En Afrique de l’Ouest, l’interopérabilité des paiements mobiles dope le commerce transfrontalier",
                "deck": "La mise en service d’une chambre de compensation instantanée entre huit places financières réduit de 60 % les frais de transfert pour les PME et la diaspora.",
                "cat": "monde", "sub": "Afrique", "badge": None, "status": "publie",
                "author": "j-3", "pub": hours_ago(9), "read_time": 5,
                "img": IMAGES["societe"], "cap": "Les marchés urbains adoptent rapidement les règlements instantanés par QR code.", "cred": "Aminata Kouyaté / Le Méridien",
                "tags": ["Afrique", "Finance", "Diaspora", "Numérique"],
                "views": 21300, "comp": 78,
                "blocks": [{"id": "b-100", "type": "paragraph", "text": "Pour une commerçante de tissus entre Abidjan et Dakar, régler un fournisseur prenait encore trois jours ouvrés et coûtait jusqu’à 7 % de commission de change. Depuis la connexion des portefeuilles mobiles au nouveau protocole régional, l’opération s’effectue en quatre secondes."}],
            },
            {
                "key": "art-11", "slug": "opinion-reindustrialisation-ne-se-decretera-pas-sans-formation",
                "kicker": "Éditorial · Idées",
                "title": "« La réindustrialisation ne se décrétera pas sans réhabiliter les lycées professionnels »",
                "deck": "Par Mathieu Lefort. Les annonces d’usines nouvelles butent déjà sur une pénurie critique de techniciens de maintenance et d’automaticiens.",
                "cat": "economie", "sub": "Emploi", "badge": "Opinion", "status": "publie",
                "author": "j-2", "pub": hours_ago(10), "read_time": 4,
                "img": IMAGES["sciences"], "cap": "La montée en gamme industrielle exige des compétences techniques de pointe.", "cred": "Clara Moreau / Le Méridien",
                "tags": ["Éditorial", "Industrie", "Formation", "Éducation"],
                "views": 18750, "comp": 81,
                "blocks": [{"id": "b-110", "type": "paragraph", "text": "Chaque trimestre apporte son lot de poses de première pierre et de communiqués enthousiastes. Pourtant, sur le terrain, les chefs d’atelier posent tous la même question : qui fera tourner ces lignes automatisées ? Pendant trente ans, l’orientation scolaire a relégué les filières techniques au rang de voie de secours."}],
            },
            {
                "key": "art-12", "slug": "fact-check-non-le-nouveau-compteur-ne-coupe-pas-chauffage-sans-preavis",
                "kicker": "Vérification · Désinformation",
                "title": "Non, la réforme des tarifs horaires n’autorise pas la coupure à distance du chauffage des particuliers",
                "deck": "Une vidéo virale affirme qu’un décret permettrait aux fournisseurs d’éteindre les radiateurs sans accord du foyer. Le texte concerne en réalité des contrats volontaires effaçables.",
                "cat": "societe", "sub": "Numérique", "badge": "Fact-check", "status": "publie",
                "author": "j-6", "pub": hours_ago(11), "read_time": 4,
                "img": IMAGES["politique"], "cap": "Les textes réglementaires publiés au Journal officiel encadrent strictement le consentement des usagers.", "cred": "Lucas Varenne / Le Méridien",
                "tags": ["Fact-check", "Énergie", "Consommation"],
                "views": 28400, "comp": 85, "verdict": "Faux",
                "claim": "Un nouveau décret permettrait de couper automatiquement le chauffage des ménages sans leur consentement.",
                "blocks": [
                    {"id": "b-120", "type": "paragraph", "text": "Partagée plus de 45 000 fois en quarante-huit heures sur les messageries, une séquence affirme que les gestionnaires de réseau vont « brider à distance les logements mal isolés dès janvier ». Vérification faite auprès du régulateur de l’énergie et des textes officiels, cette affirmation est fausse."},
                    {"id": "b-121", "type": "callout", "title": "Ce que dit exactement l’arrêté", "text": "Le dispositif d’effacement piloté repose exclusivement sur une souscription volontaire donnant droit à une remise tarifaire de 18 %, avec possibilité de dérogation manuelle à tout moment."},
                ],
            },
            {
                "key": "art-13", "slug": "assemblee-projet-loi-transparence-algorithmes-publics",
                "kicker": "Parlement · Numérique public",
                "title": "L’Assemblée examine la publication obligatoire des codes sources des algorithmes administratifs",
                "deck": "Allocations, affectations universitaires et contrôles fiscaux : les députés débattent d’un droit d’audit citoyen renforcé.",
                "cat": "politique", "sub": "Parlement", "badge": None, "status": "publie",
                "author": "j-1", "pub": hours_ago(13), "read_time": 4,
                "img": IMAGES["sommet"], "cap": "Débat en commission mixte sur la transparence des systèmes décisionnels de l’État.", "cred": "Lucas Varenne / Le Méridien",
                "tags": ["Parlement", "Algorithmes", "Service public"],
                "views": 9840, "comp": 74,
                "blocks": [{"id": "b-130", "type": "paragraph", "text": "La commission des lois a adopté en première lecture un amendement obligeant chaque ministère à documenter publiquement les critères de pondération utilisés par ses outils d’aide à la décision."}],
            },
            {
                "key": "art-14", "slug": "dette-publique-agence-notation-scenarios-2027",
                "kicker": "Finances publiques · Conjoncture",
                "title": "Croissance molle et recettes fiscales en retrait : l’équation budgétaire se resserre pour 2027",
                "deck": "Les économistes de l’Institut Monétaire de Lyon anticipent un effort supplémentaire de 18 milliards d’euros pour stabiliser la trajectoire de déficit.",
                "cat": "economie", "sub": "Finances publiques", "badge": "Analyse", "status": "publie",
                "author": "j-2", "pub": hours_ago(15), "read_time": 5,
                "img": IMAGES["politique"], "cap": "Les services budgétaires ajustent leurs prévisions de recettes avant le printemps.", "cred": "Lucas Varenne / Le Méridien",
                "tags": ["Budget", "Dette", "Économie"],
                "premium": True, "views": 15200, "comp": 76,
                "blocks": [{"id": "b-140", "type": "paragraph", "text": "Le ralentissement des transactions immobilières et la modération de la consommation des ménages pèsent directement sur les rentrées de TVA. Dans sa note de conjoncture trimestrielle, l’Institut Monétaire de Lyon alerte sur la nécessité de cibler la dépense publique sans casser l’investissement productif."}],
            },
            {
                "key": "art-15", "slug": "amerique-latine-lithium-cooperation-transformation-locale",
                "kicker": "Ressources · Amériques",
                "title": "Dans le triangle andin, la bataille pour raffiner le lithium sur place s’intensifie",
                "deck": "Plutôt que d’exporter du minerai brut, les pays producteurs exigent désormais des partenariats industriels incluant transfert technologique et gestion stricte de l’eau.",
                "cat": "monde", "sub": "Amériques", "badge": None, "status": "publie",
                "author": "j-3", "pub": hours_ago(18), "read_time": 5,
                "img": IMAGES["planete"], "cap": "Les salars d’altitude concentrent plus de la moitié des réserves mondiales connues.", "cred": "Aminata Kouyaté / Le Méridien",
                "tags": ["Lithium", "Amériques", "Batteries", "Eau"],
                "views": 12900, "comp": 73,
                "blocks": [{"id": "b-150", "type": "paragraph", "text": "Les contrats miniers signés cette année marquent une rupture nette avec le modèle extractif classique : les gouvernements locaux conditionnent l’accès aux gisements à l’installation d’unités de raffinage sur leur territoire."}],
            },
            {
                "key": "art-16", "slug": "hopitaux-publics-organisation-gardes-medecins-generalistes",
                "kicker": "Santé · Territoires",
                "title": "Comment trois départements ont réduit de moitié le recours à l’intérim médical hospitalier",
                "deck": "Création de pôles territoriaux mutualisés et accueil des internes en milieu rural : une expérience de terrain qui inspire le ministère.",
                "cat": "societe", "sub": "Santé", "badge": None, "status": "publie",
                "author": "j-4", "pub": hours_ago(20), "read_time": 6,
                "img": IMAGES["societe"], "cap": "Les maisons de santé pluri-professionnelles travaillent en lien direct avec les centres hospitaliers de proximité.", "cred": "Julien Mercier-Valois / Le Méridien",
                "tags": ["Santé", "Hôpital", "Territoires"],
                "views": 17600, "comp": 80,
                "blocks": [{"id": "b-160", "type": "paragraph", "text": "Plutôt que de laisser chaque hôpital de sous-préfecture négocier seul des tarifs exorbitants pour boucler ses plannings d’urgences, les directions hospitalières de trois départements ont mis en place une équipe territoriale commune."}],
            },
            {
                "key": "art-17", "slug": "opinion-democratie-locale-budget-participatif-limites",
                "kicker": "Tribune · Vie publique",
                "title": "« Les budgets participatifs ne suffisent pas si le pouvoir de décision reste symbolique »",
                "deck": "Par Camille Desrosiers. Pour retrouver la confiance civique, les assemblées citoyennes doivent pouvoir suivre l’exécution réelle des projets votés.",
                "cat": "politique", "sub": "Élections", "badge": "Opinion", "status": "publie",
                "author": "j-1", "pub": hours_ago(22), "read_time": 4,
                "img": IMAGES["politique"], "cap": "Les conseils de quartier cherchent un second souffle entre deux scrutins municipaux.", "cred": "Lucas Varenne / Le Méridien",
                "tags": ["Démocratie", "Opinion", "Villes"],
                "views": 8450, "comp": 77,
                "blocks": [{"id": "b-170", "type": "paragraph", "text": "Moins de 3 % des investissements municipaux sont aujourd’hui soumis à délibération directe. Quand les bancs publics ou les pistes votés mettent quatre ans à voir le jour, la participation s’érode mécaniquement."}],
            },
            {
                "key": "art-18", "slug": "asie-semi-conducteurs-chaines-approvisionnement-europe",
                "kicker": "Commerce · Tech mondiale",
                "title": "Semi-conducteurs : l’Asie de l’Est diversifie ses sites d’assemblage vers le Sud-Est et l’Europe",
                "deck": "Pour sécuriser leurs clients automobiles et industriels, les fondeurs asiatiques investissent dans des usines de conditionnement hors de leurs bases historiques.",
                "cat": "monde", "sub": "Asie", "badge": None, "status": "publie",
                "author": "j-3", "pub": hours_ago(25), "read_time": 5,
                "img": IMAGES["sciences"], "cap": "La fabrication de puces reste l’industrie la plus mondialisée de la planète.", "cred": "Clara Moreau / Le Méridien",
                "tags": ["Asie", "Semi-conducteurs", "Industrie"],
                "views": 13800, "comp": 74,
                "blocks": [{"id": "b-180", "type": "paragraph", "text": "Les tensions commerciales ont accéléré le mouvement : désormais, les constructeurs européens exigent une double source géographique pour chaque composant critique embarqué dans leurs véhicules électriques."}],
            },
            {
                "key": "art-19", "slug": "logement-etudiant-reconversion-bureaux-vacants-lyon",
                "kicker": "Logement · Urbanisme",
                "title": "Transformer des immeubles de bureaux vides en résidences étudiantes : le pari lyonnais",
                "deck": "Face au taux de vacance tertiaire record dans certaines zones d’affaires, promoteurs publics et bailleurs testent des opérations réversibles.",
                "cat": "societe", "sub": "Logement", "badge": None, "status": "publie",
                "author": "j-4", "pub": hours_ago(28), "read_time": 5,
                "img": IMAGES["societe"], "cap": "Les quartiers tertiaires des années 1990 cherchent une seconde vie résidentielle.", "cred": "Julien Mercier-Valois / Le Méridien",
                "tags": ["Logement", "Lyon", "Architecture"],
                "views": 15900, "comp": 75,
                "blocks": [{"id": "b-190", "type": "paragraph", "text": "La technique reste complexe — gaines de ventilation, lumière naturelle en cœur d’îlot, isolation acoustique — mais les économies de carbone par rapport à une démolition-reconstruction dépassent 45 %."}],
            },
            {
                "key": "art-20", "slug": "pme-industrielles-taux-interet-credit-investissement",
                "kicker": "Entreprises · Financement",
                "title": "Crédit aux PME : la stabilisation des taux redonne de l’air aux projets de robotisation",
                "deck": "Après dix-huit mois d’attentisme, les carnets d’investissement des sous-traitants mécaniques repartent prudemment à la hausse.",
                "cat": "economie", "sub": "Industrie", "badge": None, "status": "publie",
                "author": "j-2", "pub": hours_ago(30), "read_time": 4,
                "img": IMAGES["economie"], "cap": "Les banques régionales assouplissent légèrement leurs conditions pour la modernisation énergétique des ateliers.", "cred": "Nadia Salhi / Le Méridien",
                "tags": ["PME", "Banques", "Industrie"],
                "views": 9200, "comp": 71,
                "blocks": [{"id": "b-200", "type": "paragraph", "text": "La détente progressive des conditions d’emprunt à moyen terme permet aux dirigeants de PME de relancer les commandes de machines-outils à commande numérique reportées depuis 2024."}],
            },
            {
                "key": "art-21", "slug": "reforme-justice-proximite-delais-audiences-civiles",
                "kicker": "Justice · Enquête",
                "title": "Justice civile : pourquoi les délais d’audiencement restent supérieurs à quatorze mois",
                "deck": "Manque de greffiers, multiplication des litiges de consommation et numérisation inachevée : état des lieux dans six tribunaux judiciaires.",
                "cat": "societe", "sub": "Justice", "badge": "Enquête", "status": "publie",
                "author": "j-4", "pub": hours_ago(34), "read_time": 6,
                "img": IMAGES["politique"], "cap": "Les juridictions de première instance peinent à résorber le stock des dossiers familiaux et locatifs.", "cred": "Lucas Varenne / Le Méridien",
                "tags": ["Justice", "Tribunaux", "Service public"],
                "premium": True, "views": 13450, "comp": 78,
                "blocks": [{"id": "b-210", "type": "paragraph", "text": "Derrière la réforme des modes de médiation préalable, les chefs de juridiction soulignent que l’attractivité des métiers du greffe reste le nœud principal du ralentissement."}],
            },
            {
                "key": "art-22", "slug": "fact-check-taux-chomage-jeunes-comparaison-europeenne",
                "kicker": "Vérification · Économie",
                "title": "La France affiche-t-elle « le pire chômage des jeunes d’Europe », comme l’affirme un tract viral ?",
                "deck": "Nous avons vérifié les séries harmonisées d’Eurostat sur les 15–24 ans : la statistique mélange actifs en formation et étudiants.",
                "cat": "economie", "sub": "Emploi", "badge": "Fact-check", "status": "publie",
                "author": "j-2", "pub": hours_ago(38), "read_time": 4,
                "img": IMAGES["societe"], "cap": "L’apprentissage modifie fortement la comparaison statistique entre pays européens.", "cred": "Nadia Salhi / Le Méridien",
                "tags": ["Fact-check", "Emploi", "Europe"],
                "views": 19600, "comp": 82, "verdict": "Trompeur",
                "claim": "La France aurait le taux de chômage des jeunes le plus élevé de l’Union européenne.",
                "blocks": [{"id": "b-220", "type": "paragraph", "text": "Le chiffre de 17,4 % cité dans le tract existe bien dans les tableaux trimestriels, mais il ne concerne que les jeunes actifs sur le marché du travail, et non l’ensemble d’une classe d’âge. Rapporté à la population totale des 15–24 ans, l’indicateur se situe dans la moyenne européenne."}],
            },
            {
                "key": "art-23", "slug": "cinema-independant-salles-art-essai-frequentation-automne",
                "kicker": "Cinéma · Salles obscures",
                "title": "Les salles d’art et d’essai signent leur meilleure rentrée depuis huit ans grâce aux premiers films",
                "deck": "Portés par le bouche-à-oreille étudiant et des tarifs jeunes à 5 euros, les cinémas indépendants regagnent un public de moins de trente ans.",
                "cat": "culture", "sub": "Cinéma", "badge": None, "status": "publie",
                "author": "j-5", "pub": hours_ago(40), "read_time": 5,
                "img": IMAGES["culture"], "cap": "Les rencontres avec les équipes de films après les séances connaissent un net regain d’intérêt.", "cred": "Olivier Tardieu / Le Méridien",
                "tags": ["Cinéma", "Culture", "Jeunesse"],
                "views": 11850, "comp": 79,
                "blocks": [{"id": "b-230", "type": "paragraph", "text": "À rebours des prédictions annonçant la désertion définitive des salles au profit des plateformes, les exploitants indépendants constatent une hausse de 16 % des entrées sur les œuvres d’auteur francophones."}],
            },
            {
                "key": "art-24", "slug": "edition-roman-francophone-rentree-litteraire-voix-nouvelles",
                "kicker": "Livres · Critique",
                "title": "Rentrée littéraire : pourquoi les maisons indépendantes dominent les sélections critiques",
                "deck": "Moins de titres publiés, mais un travail éditorial au long cours qui porte ses fruits dans les librairies de quartier.",
                "cat": "culture", "sub": "Livres", "badge": "Analyse", "status": "publie",
                "author": "j-5", "pub": hours_ago(44), "read_time": 5,
                "img": IMAGES["culture"], "cap": "Les librairies indépendantes jouent un rôle décisif de prescriptrices.", "cred": "Olivier Tardieu / Le Méridien",
                "tags": ["Littérature", "Édition", "Librairies"],
                "premium": True, "views": 10300, "comp": 83,
                "blocks": [{"id": "b-240", "type": "paragraph", "text": "Trois maisons de taille moyenne fondées ces dix dernières années trustent cette saison les tables de recommandations des libraires, confirmant la vitalité des récits documentaires et transnationaux."}],
            },
            {
                "key": "art-25", "slug": "architecture-bois-grand-equipement-public-bois-local",
                "kicker": "Architecture · Savoir-faire",
                "title": "Construire des lycées et médiathèques en bois local : la révolution discrète des charpentiers",
                "deck": "Des Alpes aux Vosges, les filières courtes s’organisent pour répondre aux normes incendie et acoustiques des bâtiments publics.",
                "cat": "culture", "sub": "Architecture", "badge": None, "status": "publie",
                "author": "j-5", "pub": hours_ago(48), "read_time": 5,
                "img": IMAGES["politique"], "cap": "Les charpentes préfabriquées réduisent de moitié la durée des chantiers en site urbain.", "cred": "Olivier Tardieu / Le Méridien",
                "tags": ["Architecture", "Bois", "Écologie"],
                "views": 8700, "comp": 74,
                "blocks": [{"id": "b-250", "type": "paragraph", "text": "Longtemps cantonné aux pavillons individuels, le bois d’ingénierie s’impose désormais dans des bâtiments de quatre à six étages."}],
            },
            {
                "key": "art-26", "slug": "opinion-culture-patrimoine-gratuité-musees-jeunes",
                "kicker": "Tribune · Politiques culturelles",
                "title": "« Préserver la gratuité des collections permanentes est un investissement démocratique vital »",
                "deck": "Par Hélène Chavanne. Alors que plusieurs métropoles envisagent des droits d’entrée, l’accès libre demeure le premier levier de mixité dans les musées.",
                "cat": "culture", "sub": "Expositions", "badge": "Opinion", "status": "publie",
                "author": "j-5", "pub": hours_ago(52), "read_time": 4,
                "img": IMAGES["culture"], "cap": "Les galeries permanentes attirent de nombreux visiteurs spontanés en fin d’après-midi.", "cred": "Olivier Tardieu / Le Méridien",
                "tags": ["Musées", "Opinion", "Culture"],
                "views": 9400, "comp": 80,
                "blocks": [{"id": "b-260", "type": "paragraph", "text": "À l’heure où la pression budgétaire pèse sur les établissements culturels, tarifer l’accès aux collections permanentes ferait reculer les publics occasionnels et scolaires."}],
            },
            {
                "key": "art-27", "slug": "espace-lanceur-europeen-mise-en-orbite-satellites-climatiques",
                "kicker": "Espace · Observation",
                "title": "Observation terrestre : deux nouveaux satellites européens vont mesurer l’humidité des sols en continu",
                "deck": "Mis en orbite depuis Kourou, ces capteurs radar fourniront des données ouvertes aux services agricoles et de prévention des crues.",
                "cat": "sciences", "sub": "Espace", "badge": None, "status": "publie",
                "author": "j-6", "pub": hours_ago(55), "read_time": 5,
                "img": IMAGES["sciences"], "cap": "Le programme d’observation radar complète la constellation environnementale continentale.", "cred": "Clara Moreau / Le Méridien",
                "tags": ["Espace", "Satellites", "Climat"],
                "views": 17100, "comp": 77, "dossier": "dos-2",
                "blocks": [{"id": "b-270", "type": "paragraph", "text": "Capables de traverser la couverture nuageuse de jour comme de nuit, les deux instruments offriront une résolution de vingt mètres sur l’ensemble des bassins versants."}],
            },
            {
                "key": "art-28", "slug": "medecine-therapie-cellulaire-essai-clinique-lyon-bordeaux",
                "kicker": "Médecine · Recherche clinique",
                "title": "Thérapies ciblées : des résultats encourageants dans un essai académique mené à Lyon et Bordeaux",
                "deck": "Un protocole public associant quatre CHU réduit de 40 % les effets secondaires lourds chez des patients suivis sur vingt-quatre mois.",
                "cat": "sciences", "sub": "Médecine", "badge": "Enquête", "status": "publie",
                "author": "j-6", "pub": hours_ago(60), "read_time": 6,
                "img": IMAGES["sciences"], "cap": "La recherche académique publique tente de maintenir des coûts de production accessibles à l’hôpital.", "cred": "Clara Moreau / Le Méridien",
                "tags": ["Médecine", "Recherche", "Santé"],
                "premium": True, "views": 19200, "comp": 84,
                "blocks": [{"id": "b-280", "type": "paragraph", "text": "L’originalité du consortium repose sur la fabrication des vecteurs directement au sein des unités hospitalières de thérapie cellulaire, divisant par quatre le coût du traitement."}],
            },
            {
                "key": "art-29", "slug": "ethique-ia-modeles-ouverts-universites-europeennes",
                "kicker": "Numérique · Régulation",
                "title": "Douze universités européennes s’allient pour auditer les biais linguistiques des grands modèles",
                "deck": "Le consortium publie un banc d’évaluation multilingue couvrant le français, les langues régionales et les créoles.",
                "cat": "sciences", "sub": "Éthique", "badge": None, "status": "publie",
                "author": "j-6", "pub": hours_ago(64), "read_time": 4,
                "img": IMAGES["sciences"], "cap": "Les chercheurs mesurent la fiabilité factuelle des réponses dans seize langues.", "cred": "Clara Moreau / Le Méridien",
                "tags": ["Numérique", "Universités", "Langues"],
                "views": 14100, "comp": 75, "dossier": "dos-2",
                "blocks": [{"id": "b-290", "type": "paragraph", "text": "Trop souvent évalués uniquement sur des corpus anglophones, les systèmes automatisés présentent des taux d’erreur nettement plus élevés sur les textes juridiques et médicaux francophones."}],
            },
            {
                "key": "art-30", "slug": "fact-check-non-5g-ne-provoque-pas-hausse-foudre",
                "kicker": "Vérification · Sciences",
                "title": "Non, les antennes relais n’attirent pas davantage la foudre lors des orages d’été",
                "deck": "Une rumeur récurrente lie la densité des antennes télécoms aux orages violents. Les relevés météorologiques confirment l’absence de lien.",
                "cat": "sciences", "sub": "Numérique", "badge": "Fact-check", "status": "publie",
                "author": "j-6", "pub": hours_ago(68), "read_time": 3,
                "img": IMAGES["planete"], "cap": "Les réseaux de détection d’impacts suivent les orages depuis plus de trente ans.", "cred": "Solène Béranger / Le Méridien",
                "tags": ["Fact-check", "Sciences", "Météo"],
                "views": 16200, "comp": 83, "verdict": "Faux",
                "claim": "Le déploiement des antennes télécoms augmenterait la fréquence des coups de foudre en zone rurale.",
                "blocks": [{"id": "b-300", "type": "paragraph", "text": "Les ondes radioélectriques ne modifient ni l’ionisation de la haute atmosphère ni la formation des cumulonimbus."}],
            },
            {
                "key": "art-31", "slug": "oceans-aires-marines-protegees-peche-artisanale-mediterranee",
                "kicker": "Océans · Biodiversité",
                "title": "En Méditerranée, les zones de non-prélèvement régénèrent les stocks côtiers en trois ans",
                "deck": "Pêcheurs artisans et biologistes marins dressent un bilan commun encourageant autour de quatre réserves pilotes.",
                "cat": "planete", "sub": "Océans", "badge": None, "status": "publie",
                "author": "j-7", "pub": hours_ago(72), "read_time": 5,
                "img": IMAGES["economie"], "cap": "La protection stricte des herbiers favorise le retour des espèces juvéniles.", "cred": "Solène Béranger / Le Méridien",
                "tags": ["Océans", "Biodiversité", "Pêche"],
                "views": 15400, "comp": 81, "dossier": "dos-3",
                "blocks": [{"id": "b-310", "type": "paragraph", "text": "À la périphérie des périmètres sanctuarisés, les prises des petits métiers ont augmenté de 22 %, prouvant l’effet de débordement écologique."}],
            },
            {
                "key": "art-32", "slug": "agriculture-agroforesterie-haies-bocage-rendements-ble",
                "kicker": "Agriculture · Adaptation",
                "title": "Replanter des haies pour protéger les moissons : l’agroforesterie convainc les céréaliers",
                "deck": "Effet brise-vent, rétention d’eau et abri pour les auxiliaires des cultures : les exploitations pilotes publient leurs chiffres sur cinq récoltes.",
                "cat": "planete", "sub": "Agriculture", "badge": "Analyse", "status": "publie",
                "author": "j-7", "pub": hours_ago(76), "read_time": 6,
                "img": IMAGES["planete"], "cap": "Les linéaires d’arbres champêtres limitent l’évaporation lors des coups de chaud de juin.", "cred": "Solène Béranger / Le Méridien",
                "tags": ["Agriculture", "Climat", "Biodiversité"],
                "premium": True, "views": 13200, "comp": 79, "dossier": "dos-3",
                "blocks": [{"id": "b-320", "type": "paragraph", "text": "Longtemps arrachées pour faciliter le passage des engins géants, les haies bocagères reviennent en bandes espacées adaptées aux largeurs des moissonneuses modernes."}],
            },
            {
                "key": "art-33", "slug": "biodiversite-trame-noire-eclairage-public-communes",
                "kicker": "Territoires · Écologie",
                "title": "Trame noire : plus de 14 000 communes modulent désormais l’éclairage public la nuit",
                "deck": "Au-delà des économies d’électricité, les inventaires montrent un retour rapide des insectes pollinisateurs et des chauves-souris.",
                "cat": "planete", "sub": "Biodiversité", "badge": None, "status": "publie",
                "author": "j-7", "pub": hours_ago(80), "read_time": 4,
                "img": IMAGES["societe"], "cap": "Les luminaires à détection et spectre ambré limitent la pollution lumineuse.", "cred": "Solène Béranger / Le Méridien",
                "tags": ["Biodiversité", "Communes", "Énergie"],
                "views": 10900, "comp": 76,
                "blocks": [{"id": "b-330", "type": "paragraph", "text": "La baisse des factures communales d’éclairage, de l’ordre de 35 % à 50 %, a financé en moins de trois ans la rénovation des mâts équipés de capteurs."}],
            },
            {
                "key": "art-34", "slug": "fact-check-non-panneaux-solaires-recyclables-a-94-pourcent",
                "kicker": "Vérification · Énergie",
                "title": "Les panneaux photovoltaïques finissent-ils tous enfouis ? Vérification sur la filière de recyclage",
                "deck": "Une publication affirme que les modules usagés ne peuvent pas être valorisés. En réalité, verre, aluminium et silicium sont récupérés à plus de 90 %.",
                "cat": "planete", "sub": "Climat", "badge": "Fact-check", "status": "publie",
                "author": "j-7", "pub": hours_ago(84), "read_time": 4,
                "img": IMAGES["economie"], "cap": "Plusieurs usines spécialisées démantèlent désormais les modules en fin de vie en Europe.", "cred": "Nadia Salhi / Le Méridien",
                "tags": ["Fact-check", "Solaire", "Recyclage"],
                "views": 21800, "comp": 84, "verdict": "Faux",
                "claim": "Les panneaux solaires en fin de vie seraient impossibles à recycler et enfouis en décharge.",
                "blocks": [{"id": "b-340", "type": "paragraph", "text": "Les usines européennes atteignent aujourd’hui un taux de valorisation matière compris entre 92 % et 95 % grâce au délaminage thermique et mécanique."}],
            },
            {
                "key": "art-35", "slug": "football-droits-televises-modele-economique-clubs-ligue",
                "kicker": "Économie du sport · Football",
                "title": "Droits audiovisuels : les clubs professionnels contraints de réinventer leur modèle budgétaire",
                "deck": "Baisse des revenus télévisés, plafonnement des masses salariales et billetterie populaire : l’équilibre fragile du football de clubs.",
                "cat": "sport", "sub": "Économie du sport", "badge": "Analyse", "status": "publie",
                "author": "j-8", "pub": hours_ago(88), "read_time": 5,
                "img": IMAGES["sport"], "cap": "Les recettes de stade et les centres de formation redeviennent centraux dans les comptes des clubs.", "cred": "Karim Benali / Le Méridien",
                "tags": ["Football", "Économie du sport", "Médias"],
                "premium": True, "views": 22400, "comp": 78,
                "blocks": [{"id": "b-350", "type": "paragraph", "text": "Longtemps dépendants d’une inflation continue des droits domestiques, les dirigeants doivent désormais ajuster les contrats de joueurs et miser sur la formation locale."}],
            },
            {
                "key": "art-36", "slug": "cyclisme-securite-peloton-innovation-casques-parcours",
                "kicker": "Cyclisme · Sécurité",
                "title": "Vitesse en hausse dans le peloton : quelles réponses techniques face aux chutes graves ?",
                "deck": "Limitation des braquets, balises de virage et zones tampons : les instances testent plusieurs mesures pour la saison prochaine.",
                "cat": "sport", "sub": "Cyclisme", "badge": None, "status": "publie",
                "author": "j-8", "pub": hours_ago(92), "read_time": 4,
                "img": IMAGES["societe"], "cap": "Les évolutions aérodynamiques des vélos ont augmenté les vitesses moyennes de 4 km/h en dix ans.", "cred": "Karim Benali / Le Méridien",
                "tags": ["Cyclisme", "Sécurité", "Sport"],
                "views": 11600, "comp": 74,
                "blocks": [{"id": "b-360", "type": "paragraph", "text": "Les organisateurs de grandes courses par étapes s’accordent sur le besoin d’harmoniser les barrières de protection dans les trois derniers kilomètres."}],
            },
            {
                "key": "art-37", "slug": "sport-feminin-diffusion-mediatique-audience-record",
                "kicker": "Société & Sport · Médias",
                "title": "Sport féminin : quand l’exposition en clair multiplie par trois le nombre de licenciées",
                "deck": "Au-delà des audiences télévisées records, les clubs amateurs font face à un afflux inédit d’inscriptions dans les catégories jeunes.",
                "cat": "sport", "sub": "Jeux", "badge": None, "status": "publie",
                "author": "j-8", "pub": hours_ago(96), "read_time": 4,
                "img": IMAGES["sport"], "cap": "Les sections féminines réclament davantage de créneaux d’équipements municipaux.", "cred": "Karim Benali / Le Méridien",
                "tags": ["Sport féminin", "Jeunesse", "Médias"],
                "views": 13800, "comp": 77,
                "blocks": [{"id": "b-370", "type": "paragraph", "text": "Pour absorber cette croissance, les collectivités doivent désormais repenser le partage horaire des gymnases et terrains synthétiques."}],
            },
            {
                "key": "art-38", "slug": "europe-mobilite-ferroviaire-trains-de-nuit-bilan-lignes",
                "kicker": "Transports · Europe",
                "title": "Trains de nuit européens : le succès populaire se heurte au vieillissement du matériel roulant",
                "deck": "Taux de remplissage supérieurs à 85 %, mais retards fréquents liés aux travaux nocturnes sur les voies : le défi industriel des opérateurs.",
                "cat": "monde", "sub": "Europe", "badge": "Enquête", "status": "publie",
                "author": "j-3", "pub": hours_ago(102), "read_time": 6,
                "img": IMAGES["societe"], "cap": "Les liaisons nocturnes relient désormais douze capitales continentales.", "cred": "Aminata Kouyaté / Le Méridien",
                "tags": ["Trains", "Europe", "Mobilités"],
                "premium": True, "views": 24900, "comp": 82,
                "blocks": [{"id": "b-380", "type": "paragraph", "text": "Les voyageurs sont au rendez-vous, mais la commande de nouvelles voitures-lits pressurisées demande quatre ans de délai auprès des constructeurs."}],
            },
            {
                "key": "art-39", "slug": "opinion-science-ouverte-financement-recherche-fondamentale",
                "kicker": "Tribune · Recherche",
                "title": "« Préservons le temps long de la recherche fondamentale face aux appels à projets courts »",
                "deck": "Par Bastien Delmas. Les découvertes de rupture naissent rarement de contrats de dix-huit mois orientés vers le marché immédiat.",
                "cat": "sciences", "sub": "Recherche", "badge": "Opinion", "status": "publie",
                "author": "j-6", "pub": hours_ago(110), "read_time": 4,
                "img": IMAGES["sciences"], "cap": "Les chercheurs consacrent près d’un tiers de leur temps à la rédaction de dossiers de financement.", "cred": "Clara Moreau / Le Méridien",
                "tags": ["Sciences", "Opinion", "Universités"],
                "views": 9700, "comp": 80,
                "blocks": [{"id": "b-390", "type": "paragraph", "text": "Redonner des crédits récurrents aux laboratoires permettrait d’explorer des pistes risquées mais décisives pour les vingt prochaines années."}],
            },
            {
                "key": "art-40", "slug": "commerce-maritime-mer-rouge-assurance-fret-2027",
                "kicker": "Commerce · Transport maritime",
                "title": "Fret maritime : comment les assureurs recalculent les primes sur les routes de l’océan Indien",
                "deck": "Enquête en attente de relecture finale sur la hausse des polices d’assurance et les itinéraires alternatifs par le Cap.",
                "cat": "economie", "sub": "Commerce", "badge": "Analyse", "status": "relecture",
                "author": "j-2", "reviewer": "j-1", "pub": hours_ago(1), "read_time": 5,
                "img": IMAGES["economie"], "cap": "Les grands porte-conteneurs ajustent leurs plans de route selon les zones de risque.", "cred": "Nadia Salhi / Le Méridien",
                "tags": ["Commerce", "Maritime", "Assurance"],
                "views": 0, "comp": 0,
                "blocks": [{"id": "b-400", "type": "paragraph", "text": "Les primes de risque de passage ont progressé de 18 % au dernier trimestre, incitant plusieurs armateurs à privilégier des contrats groupés annuels."}],
                "revisions": [(1, "Mathieu Lefort", "Soumis à relecture")],
                "notes": [("Mathieu Lefort", "Économie", "Merci de vérifier les derniers barèmes du courtier fictif Atlantique Maritime.")],
            },
            {
                "key": "art-41", "slug": "ecole-numerique-tablettes-cahiers-papier-etude-cognitive",
                "kicker": "Éducation · Pédagogie",
                "title": "Écriture manuscrite ou clavier à l’école primaire : ce que montrent cinq ans de suivi cognitif",
                "deck": "Brouillon de reportage dans quatre académies pilotes sur la place des écrans au cycle élémentaire.",
                "cat": "societe", "sub": "Éducation", "badge": None, "status": "brouillon",
                "author": "j-4", "pub": hours_ago(2), "read_time": 5,
                "img": IMAGES["societe"], "cap": "Les enseignants rééquilibrent l’usage du cahier et des outils numériques.", "cred": "Julien Mercier-Valois / Le Méridien",
                "tags": ["Éducation", "École", "Sciences cognitives"],
                "views": 0, "comp": 0,
                "blocks": [{"id": "b-410", "type": "paragraph", "text": "Les observations en classe montrent une meilleure mémorisation orthographique lorsque la prise de notes manuscrite reste quotidienne jusqu’au CM2."}],
            },
            {
                "key": "art-42", "slug": "festival-theatre-avignon-nouvelles-scenes-europeennes",
                "kicker": "Spectacle vivant · Festivals",
                "title": "Théâtre public : les jeunes metteurs en scène s’emparent des petites formes itinérantes",
                "deck": "Article validé et programmé pour la livraison culturelle de demain matin à 7 h 00.",
                "cat": "culture", "sub": "Musique", "badge": None, "status": "programme",
                "author": "j-5", "pub": hours_ahead(14), "sched": hours_ahead(14), "read_time": 4,
                "img": IMAGES["culture"], "cap": "Des compagnies jouent au plus près des communes rurales avec des dispositifs légers.", "cred": "Olivier Tardieu / Le Méridien",
                "tags": ["Théâtre", "Culture", "Territoires"],
                "views": 0, "comp": 0,
                "blocks": [{"id": "b-420", "type": "paragraph", "text": "Avec des décors démontables en deux heures, ces créations touchent un public qui ne fréquente pas les scènes nationales des centres-villes."}],
            },
        ]

        article_map = {}
        for spec in articles_spec:
            art, created = Article.objects.update_or_create(
                slug=spec["slug"],
                defaults={
                    "kicker": spec["kicker"],
                    "title": spec["title"],
                    "deck": spec["deck"],
                    "category": cats[spec["cat"]],
                    "subtopic": spec["sub"],
                    "badge": spec.get("badge"),
                    "status": spec["status"],
                    "author": authors[spec["author"]],
                    "co_author": authors[spec["co_author"]] if spec.get("co_author") else None,
                    "created_by": authors[spec["author"]].user or created_users["journaliste@lemeridien.demo"],
                    "assigned_reviewer": authors[spec["reviewer"]] if spec.get("reviewer") else None,
                    "published_at": spec["pub"],
                    "scheduled_for": spec.get("sched"),
                    "read_time_minutes": spec["read_time"],
                    "image": spec["img"],
                    "image_caption": spec["cap"],
                    "image_credit": spec["cred"],
                    "is_premium": spec.get("premium", False),
                    "is_featured": spec.get("featured", False),
                    "is_sub_featured": spec.get("sub_featured", False),
                    "is_urgent": spec.get("urgent", False),
                    "is_dont_miss": spec.get("dont_miss", False),
                    "views": spec["views"],
                    "avg_read_completion": spec["comp"],
                    "dossier": dossiers[spec["dossier"]] if spec.get("dossier") else None,
                    "fact_check_verdict": spec.get("verdict"),
                    "fact_check_claim": spec.get("claim", ""),
                    "seo_title": spec.get("seo_title", ""),
                    "seo_description": spec.get("seo_desc", ""),
                    "seo_keyword": spec.get("seo_kw", ""),
                    "blocks": spec["blocks"],
                },
            )
            tag_objs = []
            for tname in spec["tags"]:
                t, _ = Tag.objects.get_or_create(slug=slugify(tname), defaults={"name": tname})
                tag_objs.append(t)
            art.tags.set(tag_objs)
            if created:
                for ver, aname, note in spec.get("revisions", []):
                    ArticleRevision.objects.create(
                        article=art, version_number=ver, author_name=aname, note=note, title=art.title, deck=art.deck, blocks=art.blocks
                    )
                for aname, rlabel, text in spec.get("notes", []):
                    InternalNote.objects.create(article=art, author_name=aname, role_label=rlabel, text=text)
            article_map[spec["key"]] = art

        # 6. Configuration de la Une
        fp, _ = FrontPageConfig.objects.get_or_create(id=1)
        fp.featured_article = article_map["art-1"]
        fp.save()
        fp.sub_featured_articles.set([article_map["art-2"], article_map["art-3"], article_map["art-4"]])

        # 7. Médiathèque (10 médias)
        media_items = [
            ("Hémicycle du Sommet de Strasbourg", "image", IMAGES["sommet"], "Ouverture de la session plénière sur le pacte énergétique et budgétaire à Strasbourg.", "Lucas Varenne / Le Méridien", "1920 × 1080"),
            ("Terminal maritime et parc éolien offshore", "image", IMAGES["economie"], "Au large de la mer du Nord, les nouvelles interconnexions portuaires alimentent le réseau continental.", "Nadia Salhi / Le Méridien", "1600 × 1200"),
            ("Cour d’honneur de l’Hôtel municipal", "image", IMAGES["politique"], "La façade institutionnelle parisienne à l’aube avant la conférence des maires.", "Lucas Varenne / Le Méridien", "1600 × 1200"),
            ("Laboratoire d’optique quantique", "image", IMAGES["sciences"], "Banc d’essai photonique au pôle de recherche de Grenoble-Alpes.", "Clara Moreau / Le Méridien", "1600 × 1200"),
            ("Galerie de sculpture contemporaine", "image", IMAGES["culture"], "La rétrospective « Matière et Silence » attire un public record sous la verrière du Pavillon Nord.", "Olivier Tardieu / Le Méridien", "1600 × 1200"),
            ("Passerelle cyclable et piétonne au crépuscule", "image", IMAGES["societe"], "Les déplacements doux dépassent désormais la voiture individuelle sur les axes centraux.", "Nadia Salhi / Le Méridien", "1600 × 1200"),
            ("Vallée glaciaire et moraine alpine", "image", IMAGES["planete"], "Relevé hydrologique d’automne au pied du massif du Grand-Vanoise.", "Solène Béranger / Le Méridien", "1600 × 1200"),
            ("Piste d’athlétisme au soleil couchant", "image", IMAGES["sport"], "Derniers réglages avant les sélections nationales d’automne au stade Jean-Bouin.", "Karim Benali / Le Méridien", "1600 × 1200"),
            ("Synthèse audio — La Matinale du Méridien", "audio", "/audio/matinale-demo.mp3", "Épisode 142 : Comprendre le compromis énergétique européen en 12 minutes.", "Studio Le Méridien", ""),
            ("Rapport annuel sur les infrastructures hydriques (PDF)", "document", "/docs/rapport-eau-2026.pdf", "Document de travail transmis par l’Observatoire Alpin de l’Eau.", "Archives Le Méridien", ""),
        ]
        for title, mtype, url, cap, cred, dims in media_items:
            MediaAsset.objects.get_or_create(
                title=title,
                defaults={"asset_type": mtype, "external_url": url, "caption": cap, "credit": cred, "dimensions": dims, "uploaded_by": created_users["photographe@lemeridien.demo"]},
            )

        # 8. Live blogs
        live1, c1 = LiveBlog.objects.update_or_create(
            id="live-1",
            defaults={
                "slug": "suivi-direct-sommet-strasbourg-reactions-capitales",
                "title": "EN DIRECT — Sommet de Strasbourg : réactions dans les capitales après l’accord sur l’électricité",
                "summary": "Suivez heure par heure les prises de parole des délégations, les réactions des opérateurs de réseau et l’analyse de nos correspondants.",
                "category": cats["politique"],
                "is_active": True,
            },
        )
        if c1:
            LiveBlogUpdate.objects.create(live_blog=live1, title="Les gestionnaires de réseau saluent un calendrier « enfin lisible »", content="Dans un communiqué conjoint publié à Bruxelles, l’association des opérateurs de transport estime que le fonds de 68 milliards lève les principaux blocages financiers sur douze projets transfrontaliers.", author_name="Mathieu Lefort", is_key_event=True)
            LiveBlogUpdate.objects.create(live_blog=live1, title="Réaction de la commission des affaires économiques à Paris", content="La présidence de la commission annonce l’organisation de trois auditions publiques dès la semaine prochaine pour examiner l’impact sur les postes de transformation.", author_name="Camille Desrosiers")
            LiveBlogUpdate.objects.create(live_blog=live1, title="Publication de l’annexe technique sur les câbles sous-marins", content="Le document de quarante pages détaille la priorité accordée aux liaisons entre la façade atlantique, la mer du Nord et le bassin rhénan.", author_name="Camille Desrosiers")

        live2, c2 = LiveBlog.objects.update_or_create(
            id="live-2",
            defaults={
                "slug": "direct-conjoncture-marches-energie-industrie",
                "title": "EN DIRECT — Conjoncture : les annonces industrielles et budgétaires de la semaine",
                "summary": "Toutes les dépêches économiques, indicateurs trimestriels et points presse des instituts de conjoncture.",
                "category": cats["economie"],
                "is_active": True,
            },
        )
        if c2:
            LiveBlogUpdate.objects.create(live_blog=live2, title="L’Institut Monétaire de Lyon maintient sa prévision de croissance à +1,1 %", content="La note trimestrielle souligne la résistance de l’investissement industriel dans l’énergie et les transports collectifs, malgré la prudence de la consommation.", author_name="Mathieu Lefort", is_key_event=True)
            LiveBlogUpdate.objects.create(live_blog=live2, title="Ouverture d’un nouveau centre de formation maritime au Havre", content="Trois cents apprentis y seront formés chaque année à la maintenance des parcs éoliens en mer.", author_name="Julien Mercier-Valois")

        # 9. Vidéos, Podcasts, Galeries
        for vid, title, cat_slug, dur, h, thumb, summ, auth, views in [
            ("vid-1", "Coulisses de la nuit de Strasbourg : 14 heures pour sauver le pacte électrique", "politique", "04:32", 1, IMAGES["sommet"], "Notre envoyée spéciale décrypte les moments clés de la négociation nocturne.", "Camille Desrosiers", 34200),
            ("vid-2", "Immersion à bord d’un navire de maintenance éolienne en mer du Nord", "economie", "06:18", 5, IMAGES["economie"], "Reportage auprès des techniciens qui interviennent à 45 kilomètres des côtes.", "Mathieu Lefort", 21500),
            ("vid-3", "Comprendre la photonique quantique en 3 minutes avec Bastien Delmas", "sciences", "03:15", 14, IMAGES["sciences"], "Schémas animés et visite guidée d’une salle blanche à Grenoble.", "Bastien Delmas", 19400),
            ("vid-4", "Sous les Alpes : mesurer la fonte d’un glacier à 2 400 mètres", "planete", "05:44", 26, IMAGES["planete"], "Une journée avec les glaciologues de l’Observatoire Alpin de l’Eau.", "Solène Béranger", 28900),
            ("vid-5", "Visite privée : les sculptures monumentales de « Matière et Silence »", "culture", "04:08", 42, IMAGES["culture"], "La commissaire d’exposition raconte la sélection des œuvres de pierre et de bois.", "Hélène Chavanne", 12700),
            ("vid-6", "Comment les pistes cyclables protégées transforment l’heure de pointe", "societe", "03:50", 56, IMAGES["societe"], "Comptages comparés et paroles d’usagers sur les grands ponts urbains.", "Julien Mercier-Valois", 16300),
        ]:
            VideoItem.objects.update_or_create(id=vid, defaults={"title": title, "category": cats[cat_slug], "duration": dur, "published_at": hours_ago(h), "thumbnail": thumb, "summary": summ, "author_name": auth, "views": views})

        for pid, title, ser, ep, secs, dlab, h, cov, host, summ in [
            ("pod-1", "Pacte électrique européen : qui paiera vraiment la facture des câbles ?", "La Matinale du Méridien", 142, 745, "12 min", 3, IMAGES["sommet"], "Camille Desrosiers & Mathieu Lefort", "Décryptage matinal de l’accord de Strasbourg et de ses conséquences industrielles."),
            ("pod-2", "Paiements mobiles en Afrique de l’Ouest : une révolution discrète", "Correspondances", 68, 1080, "18 min", 24, IMAGES["societe"], "Aminata Kouyaté", "Reportage sonore entre les marchés de Dakar et les chambres de compensation régionales."),
            ("pod-3", "Glaciers alpins : l’heure des choix difficiles pour l’eau potable", "Terrain d’Enquête", 31, 1320, "22 min", 48, IMAGES["planete"], "Solène Béranger", "Rencontre avec des maires de montagne et des hydrologues face aux étés secs."),
            ("pod-4", "Pourquoi les jeunes retournent-ils dans les cinémas indépendants ?", "Le Goût des Idées", 89, 960, "16 min", 72, IMAGES["culture"], "Hélène Chavanne", "Débat critique autour de la vitalité des salles d’art et d’essai."),
        ]:
            PodcastItem.objects.update_or_create(id=pid, defaults={"title": title, "series": ser, "episode_number": ep, "duration_seconds": secs, "duration_label": dlab, "published_at": hours_ago(h), "cover_image": cov, "host_name": host, "summary": summ})

        for gid, title, cat_slug, photog, h, desc, photos in [
            ("gal-1", "Les coulisses de la diplomatie européenne au petit matin", "politique", "Lucas Varenne", 4, "Série en noir et blanc et tons neutres réalisée dans les couloirs et salles plénières de Strasbourg.", [(IMAGES["sommet"], "La salle plénière baignée par la lumière matinale avant le vote final.", "Lucas Varenne / Le Méridien", "Strasbourg"), (IMAGES["politique"], "Cour pavée d’un bâtiment institutionnel avant l’arrivée des délégations.", "Lucas Varenne / Le Méridien", "Paris")]),
            ("gal-2", "Façades maritimes : les nouveaux chantiers de la mer du Nord", "economie", "Nadia Salhi", 16, "Entre brume portuaire et géants d’acier, la recomposition des ports industriels.", [(IMAGES["economie"], "Chargement de composants offshore à l’aube sur le terminal Est.", "Nadia Salhi / Le Méridien", "Dunkerque"), (IMAGES["societe"], "Relève des équipes portuaires à la tombée du jour.", "Nadia Salhi / Le Méridien", "Le Havre")]),
            ("gal-3", "Silence de pierre : dans les salles du Pavillon Nord", "culture", "Olivier Tardieu", 30, "Étude photographique sur les jeux de lumière naturelle autour des sculptures monumentales.", [(IMAGES["culture"], "Visiteur face au monolithe calcaire central.", "Olivier Tardieu / Le Méridien", "Paris"), (IMAGES["politique"], "L’architecture classique du bâtiment qui abrite l’annexe temporaire.", "Olivier Tardieu / Le Méridien", "Paris")]),
            ("gal-4", "Lignes de crête : relevés d’automne en haute montagne", "planete", "Solène Béranger", 50, "Carnet visuel de notre reportage sur le suivi hydrologique des glaciers alpins.", [(IMAGES["planete"], "Le torrent de fonte serpente au pied des moraines sombres.", "Solène Béranger / Le Méridien", "Vanoise"), (IMAGES["sport"], "Les dernières lueurs d’automne en vallée.", "Solène Béranger / Le Méridien", "Chambéry")]),
        ]:
            gal, created = PhotoGallery.objects.update_or_create(id=gid, defaults={"title": title, "category": cats[cat_slug], "photographer": photog, "published_at": hours_ago(h), "description": desc})
            if created:
                for order, (src, cap, cred, loc) in enumerate(photos):
                    GalleryPhoto.objects.create(gallery=gal, src=src, caption=cap, credit=cred, location=loc, order=order)

        # 10. Sondages (3)
        if not Poll.objects.exists():
            polls_spec = [
                ("Quelle priorité devrait guider les investissements publics européens d’ici 2030 ?", "economie", True, 5, [("Les réseaux électriques et la transition énergétique", 1482), ("Les transports ferroviaires du quotidien", 1126), ("La recherche scientifique et les universités", 864), ("La formation professionnelle et l’industrie locale", 618)]),
                ("Êtes-vous favorable à la modulation nocturne de l’éclairage public dans votre commune ?", "planete", False, 10, [("Oui, avec détection de mouvement sur les axes piétons", 2340), ("Oui, extinction complète entre minuit et 5 h", 890), ("Non, je préfère un éclairage continu réduit", 640)]),
                ("Quel format d’information consultez-vous le plus souvent sur Le Méridien ?", "societe", False, 14, [("Les enquêtes de fond et grands formats", 1920), ("La synthèse matinale et les brèves", 1310), ("Les articles de vérification (Fact-check)", 790)]),
            ]
            for q, cslug, active, d, opts in polls_spec:
                p = Poll.objects.create(question=q, category=cats[cslug], is_active=active, closes_at=today + timedelta(days=d))
                for label, cnt in opts:
                    PollOption.objects.create(poll=p, label=label, votes_count=cnt)

        # 11. Commentaires (15)
        if not Comment.objects.exists():
            c1 = Comment.objects.create(article=article_map["art-1"], author_name="Claire-Marie Laurent", author_badge="Abonnée", content="Enfin un accord qui s’attaque à la question concrète des interconnexions plutôt que de multiplier les objectifs déclaratifs. Reste à suivre le rythme réel des autorisations locales.", status="approuve", helpful_count=34, not_helpful_count=2)
            Comment.objects.create(article=article_map["art-1"], author_name="Thomas Vignal", content="Tout à fait d’accord : sans lignes haute tension modernisées, les prix négatifs le week-end continueront de décourager les investissements.", status="approuve", helpful_count=12, not_helpful_count=1, parent=c1)
            for akey, aname, badge, cont, st, up, down in [
                ("art-1", "Nadia Bencherif", "Abonnée", "Le graphique sur les capacités prévues jusqu’en 2035 est très éclairant. Une comparaison avec les coûts de raccordement sous-marins serait un bon prolongement.", "approuve", 19, 0),
                ("art-2", "Jean-Luc Perrin", "", "En tant qu’élu d’une commune périurbaine de 3 800 habitants, je confirme l’écart croissant entre nos besoins scolaires et la dotation calculée sur des bases anciennes.", "approuve", 27, 3),
                ("art-3", "Marc-Antoine Gauthier", "", "La question des centres de formation technique est centrale. Beaucoup de jeunes ignorent les débouchés industriels dans la maintenance maritime.", "approuve", 15, 1),
                ("art-4", "Dr. Élodie Masson", "Abonnée", "Travailler sur nitrure de silicium à température ambiante réduit drastiquement la facture d’infrastructure des laboratoires académiques. Article très rigoureux.", "approuve", 41, 0),
                ("art-5", "Sébastien Rocher", "", "Les chiffres rejoignent mon observation quotidienne : en centre-ville le vélo est imbattable, mais dès qu’on vient de la deuxième couronne, les correspondances manquent.", "approuve", 22, 2),
                ("art-7", "Hélène Martel", "Abonnée", "Il est urgent d’associer les agriculteurs et les gestionnaires de barrages dans une gouvernance transparente des bassins versants.", "approuve", 18, 1),
                ("art-11", "Olivier Garnier", "", "Éditorial juste. Sans revalorisation salariale et matérielle des ateliers professionnels, les promesses industrielles resteront lettre morte.", "approuve", 29, 4),
                ("art-12", "Françoise Duval", "", "Merci pour ce fact-check clair et sourcé avec les références exactes de l’arrêté. J’ai pu rassurer mes proches qui avaient vu la vidéo.", "approuve", 38, 1),
                ("art-1", "Anonyme_94", "", "Lien promotionnel suspect pour investir dans des cryptomonnaies énergétiques — à vérifier par la modération.", "signale", 0, 9),
                ("art-2", "Pauline Moreau", "", "Est-ce que la réforme prévoit un mécanisme spécifique pour les communes touristiques littorales dont la population triple en été ?", "en_attente", 3, 0),
                ("art-5", "Lucie Fontaine", "", "Les pistes cyclables manquent encore d’entretien hivernal dans plusieurs quartiers nord.", "en_attente", 2, 0),
                ("art-6", "Antoine Bresson", "", "J’ai visité l’exposition hier matin : la scénographie sans artifice met remarquablement en valeur le grain de la pierre.", "approuve", 14, 0),
                ("art-35", "Romain Delage", "", "Les billets à prix accessibles pour les familles restent le meilleur moyen de remplir les tribunes toute la saison.", "approuve", 11, 2),
            ]:
                Comment.objects.create(article=article_map[akey], author_name=aname, author_badge=badge, content=cont, status=st, helpful_count=up, not_helpful_count=down)

        # 12. Agenda (10 événements)
        for eid, title, d, t, city, venue, cslug, desc, free in [
            ("ev-1", "Débat public : L’Europe électrique face aux défis industriels", 2, "18 h 30", "Paris", "Maison des Idées — Auditorium", "economie", "Table ronde animée par Mathieu Lefort avec deux économistes de l’énergie.", True),
            ("ev-2", "Rencontre des abonnés du Méridien à Lyon", 4, "19 h 00", "Lyon", "Médiathèque Part-Dieu", "politique", "Échange avec Camille Desrosiers sur la couverture parlementaire et les enquêtes locales.", True),
            ("ev-3", "Conférence : L’eau alpine à l’horizon 2050", 6, "18 h 00", "Grenoble", "Pôle Hydrologie & Territoires", "planete", "Présentation du dossier spécial avec projections cartographiques.", True),
            ("ev-4", "Projection-débat : Cinéma indépendant et salles de proximité", 8, "20 h 15", "Nantes", "Cinéma Le Concorde", "culture", "Avant-première suivie d’une discussion avec Hélène Chavanne.", False),
            ("ev-5", "Atelier Fact-check : Décrypter les chiffres économiques", 11, "17 h 30", "En ligne", "Webinaire ouvert aux lecteurs", "sciences", "Méthodologie de lecture des séries Eurostat et Insee avec Bastien Delmas.", True),
            ("ev-6", "Colloque Mobilités douces et couronnes périurbaines", 14, "09 h 30", "Bordeaux", "Hôtel de Ville — Salle des Archives", "societe", "Journée d’étude autour des transports en commun et pistes intercommunales.", True),
            ("ev-7", "Forum Coopération Caraïbe-Afrique francophone", 17, "14 h 00", "Genève", "Centre des Conférences Internationales", "monde", "Correspondances et tables rondes sur la sécurité alimentaire et les échanges maritimes.", False),
            ("ev-8", "Vernissage photographique : Regards sur la mer du Nord", 20, "18 h 30", "Dunkerque", "Halle Portuaire", "culture", "Exposition des tirages grand format de la rédaction.", True),
            ("ev-9", "Table ronde : Modèles économiques du sport olympique", 24, "19 h 00", "Marseille", "Auditorium du Pharo", "sport", "Avec Karim Benali et plusieurs directeurs techniques fédéraux.", True),
            ("ev-10", "Matinale hors les murs : Enregistrement en public", 28, "08 h 30", "Strasbourg", "Librairie Kléber", "politique", "Enregistrement de l’épisode 150 du podcast La Matinale du Méridien.", True),
        ]:
            EventItem.objects.update_or_create(id=eid, defaults={"title": title, "event_date": today + timedelta(days=d), "time_label": t, "city": city, "venue": venue, "category": cats[cslug], "description": desc, "is_free": free})

        # 13. Abonnements, Régie publicitaire, Newsletters, Tâches, Paramètres, Analytics
        plans_data = [
            ("plan-essentiel", "Essentiel Numérique", "Pour suivre l’actualité quotidienne sans publicité intrusive", 500, 5000, False, ["Accès illimité à tous les articles et dossiers premium", "Lecture hors-ligne de vos articles favoris sur l’application", "Newsletter quotidienne « La Matinale » dès 7 h", "Participation aux commentaires des abonnés"]),
            ("plan-integral", "Intégral & Archives", "Pour les lecteurs exigeants, chercheurs et professionnels", 1000, 10000, True, ["Tout le forfait Essentiel Numérique inclus", "Accès complet aux archives et rapports PDF téléchargeables", "Mode écoute audio intégral sur tous les grands formats", "Invitations prioritaires aux conférences et webinaires de la rédaction", "Partage de 5 articles abonnés par mois avec vos proches"]),
            ("plan-soutien", "Mécène & Indépendance", "Pour soutenir durablement le journalisme d’investigation", 2000, 20000, False, ["Tout le forfait Intégral & Archives inclus", "Deux comptes offerts pour votre entourage ou des étudiants", "Lettre mensuelle confidentielle du comité de rédaction", "Mention de remerciement (optionnelle) dans le rapport annuel de transparence"]),
        ]
        for pid, name, tag, mprice, aprice, hl, feats in plans_data:
            SubscriptionPlan.objects.update_or_create(id=pid, defaults={"name": name, "tagline": tag, "monthly_price": mprice, "annual_price": aprice, "highlighted": hl, "features": feats})

        for adv_name, title, placement, cta, tag, imp, clicks, budget in [
            ("Éditions de la Courbe", "Collection Essais d’Automne — Les nouveaux penseurs de la ville", "banniere_haut", "Découvrir le catalogue", "Disponible en librairie indépendante et au format numérique.", 184200, 3410, 48000),
            ("Crédit Coopératif Atlantique", "Financez la rénovation énergétique de vos locaux associatifs", "rectangle_sidebar", "Simuler un prêt vert", "Taux bonifié pour les collectivités, PME et coopératives.", 112500, 2180, 36000),
            ("Fondation Patrimoine & Climat", "Appel à mécénat : restaurer les vergers et haies bocagères", "native_accueil", "Soutenir un projet local", "Contenu partenaire identifié — 100 % affecté aux communes rurales.", 96400, 1890, 29000),
        ]:
            adv, _ = Advertiser.objects.get_or_create(name=adv_name)
            AdCampaign.objects.get_or_create(
                advertiser=adv,
                title=title,
                defaults={"placement": placement, "cta_label": cta, "tagline": tag, "start_date": today - timedelta(days=10), "end_date": today + timedelta(days=30), "impressions": imp, "clicks": clicks, "budget_eur": budget, "active": True},
            )

        for nid, name, freq, desc, scount in [
            ("nl-matinale", "La Matinale du Méridien", "Du lundi au samedi · 7 h 00", "Les cinq informations essentielles pour comprendre la journée en 4 minutes.", 64200),
            ("nl-enquetes", "L’Hebdo des Enquêtes", "Chaque vendredi · 17 h 30", "Nos grands formats, vérifications (Fact-check) et dossiers de la semaine.", 38900),
            ("nl-economie", "Décryptage Éco & Climat", "Mardi · 8 h 00", "L’analyse des marchés énergétiques, industriels et des politiques publiques.", 24700),
            ("nl-culture", "Les Cahiers Culture", "Jeudi · 18 h 00", "Expositions, cinéma indépendant, critiques littéraires et agenda du week-end.", 29100),
        ]:
            NewsletterTopic.objects.update_or_create(id=nid, defaults={"name": name, "frequency": freq, "description": desc, "subscriber_count": scount})

        if not NewsletterCampaign.objects.exists():
            NewsletterCampaign.objects.create(subject="Strasbourg : ce que change le pacte électrique à 68 milliards", segment="La Matinale du Méridien", template="matinale", status="envoyee", sent_at=hours_ago(4), recipients=64120, open_rate=54.2, click_rate=14.8)
            NewsletterCampaign.objects.create(subject="Enquête : nos glaciers face au partage estival de l’eau", segment="L’Hebdo des Enquêtes", template="enquete_hebdo", status="programmee", sent_at=hours_ahead(48), recipients=38900)

        if not EditorialTask.objects.exists():
            for title, aid, due, prio, done in [
                ("Relire l’enquête sur les assurances maritimes", "j-1", "Aujourd’hui · 17 h 00", "haute", False),
                ("Valider les légendes photo de la galerie Vanoise", "j-7", "Demain · 10 h 00", "normale", False),
                ("Préparer la maquette de la newsletter du vendredi", "j-5", "Jeudi · 15 h 00", "normale", True),
                ("Actualiser le fil en direct du sommet de Strasbourg", "j-2", "En continu", "haute", False),
            ]:
                EditorialTask.objects.create(title=title, assignee=authors[aid], due_date_label=due, priority=prio, done=done)

        SiteSettings.objects.update_or_create(
            id=1,
            defaults={
                "magazine_name": "Le Méridien",
                "slogan": "L’information vérifiée, le recul en plus.",
                "edition_label": "Édition numérique internationale",
                "region_coverage": "Couverture internationale et régionale",
                "logo_url": "",
                "favicon_url": "",
                "primary_color": "#102A43",
                "accent_color": "#B91C1C",
                "default_language": "fr",
                "supported_languages": ["fr", "en", "es", "ht"],
                "contact_email": "redaction@exemple.org",
                "legal_publisher": "Éditeur indépendant de démonstration",
                "legal_address": "Adresse configurable dans la console",
                "demo_disclaimer": "Plateforme éditoriale configurable — données de démonstration.",
                "seo_global_title": "Le Méridien — Magazine d’actualités indépendant",
                "seo_global_description": "Enquêtes, analyses politiques, économie, culture, sciences et planète.",
                "cookies_policy_version": "2026.11",
                "social_links": {
                    "x": "https://x.com/lemeridien_demo",
                    "facebook": "https://facebook.com/lemeridien.demo",
                    "linkedin": "https://linkedin.com/company/lemeridien-demo",
                    "instagram": "https://instagram.com/lemeridien_demo",
                    "youtube": "https://youtube.com/@lemeridien_demo",
                },
                "show_utility_ticker": False,
                "weather_display": "",
                "exchange_display": "",
            },
        )

        KeyFigure.objects.update_or_create(
            id=1,
            defaults={
                "value_label": "198 GW",
                "description": "Objectif européen de capacités d’interconnexion électrique à l’horizon 2035.",
                "series": [
                    {"annee": "2026", "valeur": 84},
                    {"annee": "2028", "valeur": 106},
                    {"annee": "2030", "valeur": 138},
                    {"annee": "2032", "valeur": 164},
                    {"annee": "2035", "valeur": 198},
                ],
            },
        )

        for jid, jtitle, jloc, jteam, jcontract, jdesc in [
            (
                "job-1",
                "Journaliste données & infographies",
                "Paris ou Lyon",
                "Desk Économie",
                "CDI",
                "Conception d'enquêtes basées sur des séries statistiques publiques et visualisation éditoriale.",
            ),
            (
                "job-2",
                "Secrétaire de rédaction",
                "Paris",
                "Édition & Qualité",
                "CDI",
                "Relecture ortho-typographique, titraille, hiérarchisation de la Une et coordination des desks.",
            ),
            (
                "job-3",
                "Correspondant(e) régional(e) Caraïbes",
                "Fort-de-France / Port-au-Prince",
                "Monde",
                "Pigiste régulier",
                "Couverture politique, économique et climatique de l'arc caribéen pour les éditions numériques.",
            ),
        ]:
            JobOpening.objects.update_or_create(
                id=jid,
                defaults={
                    "title": jtitle,
                    "location": jloc,
                    "team": jteam,
                    "contract_type": jcontract,
                    "description": jdesc,
                    "is_active": True,
                },
            )

        for idx, (vis, pv) in enumerate([(42800, 118400), (48200, 134900), (51600, 146200), (49300, 139800), (56400, 162100), (44100, 121500), (46900, 131000)]):
            DailyAnalyticsSnapshot.objects.update_or_create(
                date=today - timedelta(days=6 - idx),
                defaults={"visitors": vis, "page_views": pv, "avg_read_seconds": 278},
            )

        lectrice = created_users["lectrice@lemeridien.demo"]
        for akey in ("art-1", "art-4", "art-7"):
            Favorite.objects.get_or_create(user=lectrice, article=article_map[akey])
        for akey in ("art-1", "art-3"):
            ReadingHistory.objects.get_or_create(user=lectrice, article=article_map[akey])
        sub_nl, _ = NewsletterSubscriber.objects.get_or_create(
            email=lectrice.email, defaults={"is_confirmed": True, "confirmed_at": now}
        )
        sub_nl.topics.add("nl-matinale")

        if not ActivityLog.objects.exists():
            ActivityLog.objects.create(actor_name="Camille Desrosiers", actor_role="redacteur_en_chef", action="A publié à la Une", target="À Strasbourg, un compromis inédit redessine la carte électrique...")
            ActivityLog.objects.create(actor_name="Mathieu Lefort", actor_role="journaliste", action="A envoyé en relecture", target="Fret maritime : comment les assureurs recalculent les primes")

        self.stdout.write(self.style.SUCCESS("Base de données Le Méridien initialisée avec succès (42 articles, 8 journalistes, 9 rôles)."))
        if generated_credentials:
            self.stdout.write(self.style.WARNING("\nIdentifiants générés aléatoirement pour cette instance (à noter maintenant) :"))
            for role, email, pwd in generated_credentials:
                self.stdout.write(f"  - {role:20s} | {email:30s} | {pwd}")

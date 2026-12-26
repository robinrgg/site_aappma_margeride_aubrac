<?php
// Modèle de réglages pour l'envoi des formulaires.
// À copier sur l'hébergement sous le nom « envoi-config.php », dans le dossier qui
// CONTIENT le dossier public du site (public_html). Ne jamais l'ajouter au dépôt.
return [
    // Adresse du domaine, créée chez PlanetHoster : elle envoie les messages.
    'expediteur' => 'site@aappma-margeride-aubrac.org',
    // Qui reçoit quoi. Sans adresse précise, « contact » est utilisée.
    'destinataires' => [
        'contact' => 'contact@aappma-margeride-aubrac.org',
        'pollution' => 'milieux@aappma-margeride-aubrac.org',
        'apn' => 'jeunes@aappma-margeride-aubrac.org',
    ],
    'domaines' => ['www.aappma-margeride-aubrac.org', 'aappma-margeride-aubrac.org'],
    // Une longue suite de lettres et de chiffres au hasard.
    'sel' => 'a-remplacer',
];

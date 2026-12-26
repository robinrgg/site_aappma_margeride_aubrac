<?php
/**
 * Envoi des formulaires par e-mail. Aucune base de données, aucun enregistrement.
 *
 * Réglages : fichier « envoi-config.php » placé AU-DESSUS du dossier public du
 * site (jamais dans le dépôt). Modèle : deploy/envoi-config.exemple.php.
 */
declare(strict_types=1);

const TAILLE_PHOTO = 5 * 1024 * 1024;
const PHOTOS_MAX = 3;
const ENVOIS_PAR_HEURE = 6;

// Champs acceptés par formulaire : libellé, longueur maximale, obligatoire.
const CHAMPS = [
    'contact' => [
        'nom' => ['Nom', 100, true], 'email' => ['E-mail', 150, true],
        'sujet' => ['Sujet', 60, true], 'message' => ['Message', 4000, true],
    ],
    'pollution' => [
        'lieu' => ['Lieu', 200, true], 'date' => ['Date et heure', 30, true], 'gps' => ['Position GPS', 60, false],
        'message' => ['Observations', 4000, true], 'nom' => ['Nom', 100, false],
        'telephone' => ['Téléphone', 30, false], 'email' => ['E-mail', 150, false],
    ],
    'apn' => [
        'nom' => ['Responsable légal', 100, true], 'telephone' => ['Téléphone', 30, true], 'email' => ['E-mail', 150, true],
        'enfant' => ['Prénom de l’enfant', 60, true], 'age' => ['Âge', 2, true], 'niveau' => ['Expérience', 30, false],
        'message' => ['Question', 2000, false],
    ],
];
const TITRES = ['contact' => 'Message du site', 'pollution' => 'SIGNALEMENT DE POLLUTION', 'apn' => 'Demande d’inscription APN'];

/** Adresse de base du site : /api/envoi.php → '' ; /essai/api/envoi.php → '/essai'. */
function terminer(bool $envoye): never
{
    $base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'], 2)), '/');
    header('Location: ' . $base . ($envoye ? '/message-envoye/' : '/message-non-envoye/'), true, 303);
    exit;
}

function refuser(string $raison): never
{
    error_log('Formulaire refusé : ' . $raison);
    terminer(false);
}

/** Texte sur une ou plusieurs lignes, sans caractère de contrôle. */
function nettoyer(mixed $valeur, bool $lignes): string
{
    if (!is_string($valeur) || !mb_check_encoding($valeur, 'UTF-8')) {
        return '';
    }
    $valeur = str_replace("\r\n", "\n", $valeur);
    $valeur = preg_replace($lignes ? '/[^\P{C}\n]+/u' : '/\p{C}+/u', $lignes ? '' : ' ', $valeur) ?? '';
    return trim($valeur);
}

/** Limite le nombre d'envois par visiteur. L'adresse IP n'est gardée que hachée, une heure. */
function limiter(string $sel): void
{
    $dossier = sys_get_temp_dir() . '/aappma-envois';
    if (!is_dir($dossier) && !@mkdir($dossier, 0700, true) && !is_dir($dossier)) {
        return;
    }
    foreach (glob($dossier . '/*') ?: [] as $ancien) {
        if (filemtime($ancien) < time() - 3600) {
            @unlink($ancien);
        }
    }
    $fichier = $dossier . '/' . hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $sel);
    $envois = array_filter(array_map('intval', @file($fichier) ?: []), fn (int $t): bool => $t > time() - 3600);
    if (count($envois) >= ENVOIS_PAR_HEURE) {
        refuser('trop d’envois');
    }
    file_put_contents($fichier, implode("\n", [...$envois, time()]), LOCK_EX);
}

/** Photos vérifiées par leur contenu et renommées. Leurs données GPS sont gardées : utiles pour situer une pollution. */
function photos(): array
{
    $recues = $_FILES['photos'] ?? null;
    if (!is_array($recues) || !is_array($recues['error'])) {
        return [];
    }
    $photos = [];
    foreach ($recues['error'] as $i => $erreur) {
        if ($erreur === UPLOAD_ERR_NO_FILE) {
            continue;
        }
        if ($erreur !== UPLOAD_ERR_OK || $recues['size'][$i] > TAILLE_PHOTO || count($photos) >= PHOTOS_MAX) {
            refuser('photo refusée');
        }
        $chemin = $recues['tmp_name'][$i];
        $infos = is_uploaded_file($chemin) ? @getimagesize($chemin) : false;
        if (!$infos || !in_array($infos[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG], true) || $infos[0] * $infos[1] > 50_000_000) {
            refuser('fichier qui n’est pas une photo');
        }
        $photos[] = [
            'nom' => 'photo-' . (count($photos) + 1) . ($infos[2] === IMAGETYPE_JPEG ? '.jpg' : '.png'),
            'type' => $infos['mime'],
            'contenu' => (string) file_get_contents($chemin),
        ];
    }
    return $photos;
}

header('X-Robots-Tag: noindex');
header('Cache-Control: no-store');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    header('Allow: POST');
    exit('Méthode non autorisée');
}

// Réglages : AAPPMA_CONFIG sert aux essais ; sinon, un niveau au-dessus du site.
$chemin = getenv('AAPPMA_CONFIG') ?: dirname(__DIR__, 2) . '/envoi-config.php';
$config = is_file($chemin) ? require $chemin : null;
if (!is_array($config) || empty($config['expediteur']) || empty($config['destinataires'])) {
    refuser('réglages absents');
}

$origine = parse_url($_SERVER['HTTP_ORIGIN'] ?? '', PHP_URL_HOST);
if ($origine && !in_array($origine, $config['domaines'] ?? [], true)) {
    refuser('origine inconnue');
}

$type = $_POST['type'] ?? '';
if (!is_string($type) || !isset(CHAMPS[$type])) {
    refuser('formulaire inconnu');
}
// Pièges à robots : on répond « envoyé » sans rien envoyer.
$debut = (int) ($_POST['debut'] ?? 0);
if (($_POST['site'] ?? '') !== '' || ($debut > 0 && time() - $debut < 3)) {
    terminer(true);
}
if (($_POST['accord'] ?? '') !== 'oui') {
    refuser('accord manquant');
}

$valeurs = [];
foreach (CHAMPS[$type] as $cle => [$libelle, $max, $obligatoire]) {
    $valeur = nettoyer($_POST[$cle] ?? '', $cle === 'message');
    if (($obligatoire && $valeur === '') || mb_strlen($valeur) > $max) {
        refuser("champ « $cle »");
    }
    $valeurs[$cle] = $valeur;
}
if ($valeurs['email'] !== '' && !filter_var($valeurs['email'], FILTER_VALIDATE_EMAIL)) {
    refuser('e-mail invalide');
}
if ($type === 'apn' && (!ctype_digit($valeurs['age']) || (int) $valeurs['age'] < 8 || (int) $valeurs['age'] > 17)) {
    refuser('âge hors limites');
}
$destinataire = $config['destinataires'][$type] ?? $config['destinataires']['contact'] ?? '';
if (!filter_var($destinataire, FILTER_VALIDATE_EMAIL)) {
    refuser('destinataire absent');
}
limiter((string) ($config['sel'] ?? __FILE__));
$photos = $type === 'pollution' ? photos() : [];

$corps = '';
foreach (CHAMPS[$type] as $cle => [$libelle]) {
    if ($valeurs[$cle] !== '') {
        $corps .= $libelle . ($cle === 'message' ? " :\n" : ' : ') . $valeurs[$cle] . "\n";
    }
}
$corps .= "\n--\nEnvoyé depuis le site de l’association le " . (new DateTimeImmutable('now', new DateTimeZone('Europe/Paris')))->format('d/m/Y à H:i') . "\n";

$objet = TITRES[$type] . match ($type) {
    'contact' => ' : ' . $valeurs['sujet'],
    'pollution' => ' : ' . $valeurs['lieu'],
    'apn' => '',
};
$entetes = ['From' => $config['expediteur'], 'MIME-Version' => '1.0', 'X-Mailer' => 'site-aappma'];
if ($valeurs['email'] !== '') {
    $entetes['Reply-To'] = $valeurs['email'];
}
$texte = chunk_split(base64_encode($corps));
if ($photos) {
    $limite = 'aappma-' . bin2hex(random_bytes(12));
    $entetes['Content-Type'] = "multipart/mixed; boundary=\"$limite\"";
    $message = "--$limite\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n$texte";
    foreach ($photos as $p) {
        $message .= "--$limite\r\nContent-Type: {$p['type']}; name=\"{$p['nom']}\"\r\nContent-Disposition: attachment; filename=\"{$p['nom']}\"\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($p['contenu']));
    }
    $message .= "--$limite--\r\n";
} else {
    $entetes['Content-Type'] = 'text/plain; charset=UTF-8';
    $entetes['Content-Transfer-Encoding'] = 'base64';
    $message = $texte;
}
$envoye = mail($destinataire, mb_encode_mimeheader(mb_substr($objet, 0, 150), 'UTF-8', 'B', "\r\n"), $message, $entetes, '-f' . escapeshellarg($config['expediteur']));
if (!$envoye) {
    refuser('échec de mail()');
}
terminer(true);

import type { Lang } from './lang'

/**
 * The guide of the Android app: short, one subject at a time. English stands in for the languages not translated yet.
 * `shot`: picture of the app beside the text (handheld/guide/).
 */
export type Chapter = {
  id: string
  title: string
  shot?: 'add' | 'home' | 'saves' | 'box' | 'fix' | 'arrival' | '3ds'
  /** Numbered when `steps`. */
  lines: string[]
  steps?: boolean
  note?: string
}

const en: Chapter[] = [
  {
    id: 'games',
    title: 'Add your games',
    shot: 'add',
    lines: [
      'A folder: the one where your emulator keeps its saves. PokeHop finds every game in it.',
      'A single file: one save, wherever it is on the device.',
      'The 3DS: over Wi-Fi, for a game backed up with Checkpoint.',
    ],
    note: 'Your saves are only read. PokeHop never changes them.',
  },
  {
    id: 'route',
    title: 'Choose a route',
    shot: 'home',
    lines: [
      'Gen 3 → Black/White: from Ruby, Sapphire, Emerald, FireRed and LeafGreen.',
      'Gen 1/2 → Virtual Console: checks a Game Boy save before Poké Transporter.',
      'Advanced transfer: from one save to another, of the same generation or a later one.',
    ],
  },
  {
    id: 'saves',
    title: 'Start and arrival',
    shot: 'saves',
    steps: true,
    lines: [
      'Press the game your Pokémon leave from. For Black/White, you can choose several.',
      'Press the game where they arrive.',
      'Press “See the Pokémon”.',
    ],
    note: 'Black/White needs the National Pokédex unlocked: without it, the official route is closed too.',
  },
  {
    id: 'box',
    title: 'Pick the Pokémon',
    shot: 'box',
    lines: [
      'Press a Pokémon to see it. Press it again to take it along or leave it.',
      'A blue tick: it leaves. A wrench: it can be fixed. The others stay, and their details say why.',
      'Slide sideways to change box. The name of the box opens the list of them all.',
    ],
  },
  {
    id: 'fix',
    title: 'Fix a Pokémon',
    shot: 'fix',
    lines: [
      'It knows an HM move (Cut, Fly, Surf…): it forgets it, as with the Move Deleter.',
      'It holds Mail: the Mail is taken back.',
      'It can relearn a move of its level in its place.',
    ],
    note: 'The fix is only on the copy that leaves. In Options, you can fix them all at once.',
  },
  {
    id: 'transfer',
    title: 'Transfer',
    shot: 'arrival',
    steps: true,
    lines: [
      'See where each Pokémon lands. Only empty boxes are filled.',
      'Press “Transfer”, then confirm.',
      'PokeHop writes a new save and reads it back to check it.',
      'Save a copy of it, or send it to the 3DS.',
    ],
  },
  {
    id: '3ds',
    title: 'Back on the 3DS',
    shot: '3ds',
    steps: true,
    lines: [
      'On the 3DS, open ftpd. Its address is at the top of the screen.',
      'In PokeHop, after the transfer, send the new save to that address.',
      'On the 3DS: Checkpoint, your game, the new backup, then Restore.',
      'Start the game: your Pokémon are in their boxes.',
    ],
    note: 'Sending adds a new backup. The old ones stay.',
  },
  {
    id: 'home',
    title: 'Up to Pokémon HOME',
    steps: true,
    lines: [
      'In Black/White, put the Pokémon in box 1 and save. Poké Transporter only takes that one.',
      'On the 3DS, start Poké Transporter: they go to Pokémon Bank.',
      'From Pokémon Bank, move them to Pokémon HOME.',
    ],
    note: 'It is one way: they can’t go back to the older game.',
  },
  {
    id: 'refused',
    title: 'It is refused',
    lines: [
      'An Egg: hatch it in the game first.',
      'An HM move or Mail: PokeHop can fix it.',
      'From a Game Boy game, it holds an item: take it back in the game.',
      'The arrival game doesn’t know it, its move or its item: choose a later game.',
      'It doesn’t pass the legality check: it was changed with a cheat or an editor, and HOME would refuse it too.',
      'Already transferred: it left in an earlier trip.',
    ],
  },
  {
    id: 'safe',
    title: 'Your saves are safe',
    lines: [
      'Your saves are never changed: PokeHop always writes a new one.',
      'A dated copy is kept each time a save is read.',
      'No Pokémon already in the arrival game is replaced.',
      'In Settings, choose a folder for copies: they stay even if you uninstall the app.',
    ],
    note: 'The first time, send two or three Pokémon and look at them in the game.',
  },
]

const fr: Chapter[] = [
  {
    id: 'games',
    title: 'Ajouter tes jeux',
    shot: 'add',
    lines: [
      'Un dossier : celui où ton émulateur range ses sauvegardes. PokeHop y trouve tous tes jeux.',
      "Un seul fichier : une sauvegarde, où qu'elle soit sur l'appareil.",
      'La 3DS : en Wi-Fi, pour un jeu sauvegardé avec Checkpoint.',
    ],
    note: 'Tes sauvegardes sont seulement lues. PokeHop ne les modifie jamais.',
  },
  {
    id: 'route',
    title: 'Choisir un trajet',
    shot: 'home',
    lines: [
      '3G → Noir/Blanc : depuis Rubis, Saphir, Émeraude, Rouge Feu et Vert Feuille.',
      '1G/2G → Console virtuelle : vérifie une sauvegarde Game Boy avant Poké Transporter.',
      "Transfert avancé : d'une sauvegarde à une autre, de la même génération ou d'une plus récente.",
    ],
  },
  {
    id: 'saves',
    title: 'Départ et arrivée',
    shot: 'saves',
    steps: true,
    lines: [
      "Touche le jeu d'où partent tes Pokémon. Pour Noir/Blanc, tu peux en choisir plusieurs.",
      'Touche le jeu où ils arrivent.',
      'Touche « Voir les Pokémon ».',
    ],
    note: 'Noir/Blanc doit avoir le Pokédex National : sans lui, le trajet officiel est fermé aussi.',
  },
  {
    id: 'box',
    title: 'Choisir les Pokémon',
    shot: 'box',
    lines: [
      "Touche un Pokémon pour le voir. Touche-le encore pour l'emmener ou le laisser.",
      'Coche bleue : il part. Clé : il peut être corrigé. Les autres restent, et leur fiche dit pourquoi.',
      'Glisse sur le côté pour changer de boîte. Le nom de la boîte ouvre la liste complète.',
    ],
  },
  {
    id: 'fix',
    title: 'Corriger un Pokémon',
    shot: 'fix',
    lines: [
      "Il connaît une CS (Coupe, Vol, Surf…) : il l'oublie, comme chez l'Effaceur de capacités.",
      'Il tient une Lettre : elle est reprise.',
      'Il peut réapprendre une attaque de son niveau à la place.',
    ],
    note: 'Seule la copie qui part est corrigée. Dans Options, tu peux tous les corriger d’un coup.',
  },
  {
    id: 'transfer',
    title: 'Transférer',
    shot: 'arrival',
    steps: true,
    lines: [
      'Regarde où arrive chaque Pokémon. Seules les boîtes vides sont remplies.',
      'Touche « Transférer », puis confirme.',
      'PokeHop écrit une nouvelle sauvegarde et la relit pour la vérifier.',
      'Enregistre une copie, ou envoie-la sur la 3DS.',
    ],
  },
  {
    id: '3ds',
    title: 'Retour sur la 3DS',
    shot: '3ds',
    steps: true,
    lines: [
      "Sur la 3DS, ouvre ftpd. Son adresse est en haut de l'écran.",
      'Dans PokeHop, après le transfert, envoie la nouvelle sauvegarde à cette adresse.',
      'Sur la 3DS : Checkpoint, ton jeu, la nouvelle sauvegarde, puis Restore.',
      'Lance le jeu : tes Pokémon sont dans leurs boîtes.',
    ],
    note: "L'envoi ajoute une nouvelle sauvegarde. Les anciennes restent.",
  },
  {
    id: 'home',
    title: "Jusqu'à Pokémon HOME",
    steps: true,
    lines: [
      'Dans Noir/Blanc, mets les Pokémon dans la boîte 1 et sauvegarde. Poké Transporter ne prend que celle-là.',
      'Sur la 3DS, lance Poké Transporter : ils vont dans Pokémon Bank.',
      'Depuis Pokémon Bank, envoie-les vers Pokémon HOME.',
    ],
    note: "C'est un aller simple : ils ne peuvent pas revenir dans l'ancien jeu.",
  },
  {
    id: 'refused',
    title: 'Il est refusé',
    lines: [
      "Un Œuf : fais-le éclore dans le jeu d'abord.",
      'Une CS ou une Lettre : PokeHop peut le corriger.',
      "Il vient d'un jeu Game Boy et tient un objet : reprends-le dans le jeu.",
      "Le jeu d'arrivée ne le connaît pas, ou pas son attaque ou son objet : choisis un jeu plus récent.",
      'Il ne passe pas la vérification de légalité : il a été modifié avec un code ou un éditeur, et HOME le refuserait aussi.',
      "Déjà transféré : il est parti lors d'un autre voyage.",
    ],
  },
  {
    id: 'safe',
    title: 'Rien ne se perd',
    lines: [
      'Tes sauvegardes ne sont jamais modifiées : PokeHop en écrit toujours une nouvelle.',
      'Une copie datée est gardée à chaque lecture.',
      "Aucun Pokémon déjà présent dans le jeu d'arrivée n'est remplacé.",
      "Dans Réglages, choisis un dossier pour les copies : elles restent même si tu désinstalles l'appli.",
    ],
    note: 'La première fois, envoie deux ou trois Pokémon et regarde-les dans le jeu.',
  },
]

export const GUIDE: Record<Lang, Chapter[]> = { en, fr, es: en, de: en, it: en, ja: en }

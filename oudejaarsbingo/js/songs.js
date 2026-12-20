/* Strafliedjes: eigen foute teksten op oude, vrij te gebruiken melodieën.
   Lettergrepen met '-' gescheiden: elke lettergreep valt op één noot. */
const SONGS = [
  {
    title: 'Valse Bingo',
    tune: 'Vader Jacob',
    bpm: 112,
    bass: ['C3', 'C3', 'G2', 'G2'],
    lines: [
      { text: 'Val-se bin-go, val-se bin-go,', notes: [['C4', 1], ['D4', 1], ['E4', 1], ['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1], ['C4', 1]] },
      { text: 'dat was ik, dat was ik!', notes: [['E4', 1], ['F4', 1], ['G4', 2], ['E4', 1], ['F4', 1], ['G4', 2]] },
      { text: 'Ik riep veel te vroeg al, ik riep veel te vroeg al,', notes: [['G4', .5], ['A4', .5], ['G4', .5], ['F4', .5], ['E4', 1], ['C4', 1], ['G4', .5], ['A4', .5], ['G4', .5], ['F4', .5], ['E4', 1], ['C4', 1]] },
      { text: 'stom-me ik! Stom-me ik!', notes: [['C4', 1], ['G3', 1], ['C4', 2], ['C4', 1], ['G3', 1], ['C4', 2]] },
    ],
  },
  {
    title: 'Veel Te Snel',
    tune: 'Altijd is Kortjakje ziek',
    bpm: 116,
    bass: ['C3', 'C3', 'C3', 'C3', 'F2', 'F2', 'C3', 'C3', 'F2', 'F2', 'C3', 'C3', 'G2', 'G2', 'C3', 'C3',
      'C3', 'C3', 'F2', 'F2', 'C3', 'C3', 'G2', 'G2', 'C3', 'C3', 'F2', 'F2', 'C3', 'C3', 'G2', 'G2'],
    lines: [
      { text: 'Ik riep bin-go, veel te snel,', notes: [['C4', 1], ['C4', 1], ['G4', 1], ['G4', 1], ['A4', 1], ['A4', 1], ['G4', 2]] },
      { text: 'en nu zing ik, ja, ik wel!', notes: [['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1], ['D4', 1], ['D4', 1], ['C4', 2]] },
      { text: 'Op mijn kaart ont-brak er één,', notes: [['G4', 1], ['G4', 1], ['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1], ['D4', 2]] },
      { text: 'dus ik zing hier, heel al-leen!', notes: [['G4', 1], ['G4', 1], ['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1], ['D4', 2]] },
      { text: 'Ik riep bin-go, veel te snel,', notes: [['C4', 1], ['C4', 1], ['G4', 1], ['G4', 1], ['A4', 1], ['A4', 1], ['G4', 2]] },
      { text: 'vol-gend jaar, dan let ik wel!', notes: [['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1], ['D4', 1], ['D4', 1], ['C4', 2]] },
    ],
  },
  {
    title: 'Val-se Bing',
    tune: 'Jingle Bells',
    bpm: 156,
    bass: ['C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3',
      'F2', 'F2', 'F2', 'F2', 'C3', 'C3', 'C3', 'C3', 'D3', 'D3', 'D3', 'D3', 'G2', 'G2', 'G2', 'G2',
      'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'C3',
      'F2', 'F2', 'F2', 'F2', 'C3', 'C3', 'C3', 'C3', 'G2', 'G2', 'G2', 'G2', 'C3', 'C3', 'C3', 'C3'],
    lines: [
      { text: 'Val-se bing, val-se bing, val-se bin-go, hee!', notes: [['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', .5], ['E4', 4]] },
      { text: 'Ik riep veel te vroeg, en nu sta ik hier voor gek, o nee, nee!', notes: [['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', .5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', .5], ['E4', .5], ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 2], ['G4', 2]] },
      { text: 'Val-se bing, val-se bing, zing maar met me mee!', notes: [['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', .5], ['E4', 4]] },
      { text: 'Op naar nieuw-jaar, want dit jaar was toch een flop voor mij, ja!', notes: [['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', .5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', .5], ['E4', .5], ['G4', 1], ['G4', 1], ['F4', 1], ['D4', 1], ['C4', 4]] },
    ],
  },
  {
    title: 'Oudejaars-Blunder',
    tune: 'Auld Lang Syne',
    bpm: 92,
    bass: ['C3', 'F2', 'F2', 'F2', 'F2', 'C3', 'C3', 'C3', 'C3', 'F2', 'F2', 'F2', 'F2', 'Bb2', 'Bb2', 'Bb2',
      'Bb2', 'F2', 'F2', 'F2', 'F2', 'C3', 'C3', 'C3', 'C3', 'D3', 'D3', 'Bb2', 'C3', 'F2', 'F2', 'F2'],
    lines: [
      { text: 'Daar zat ik met mijn bin-go-kaart', notes: [['C4', 1], ['F4', 1.5], ['F4', .5], ['F4', 1], ['A4', 1], ['G4', 1.5], ['F4', .5], ['G4', 1]] },
      { text: 'en riep: ik heb hem nu!', notes: [['A4', 1], ['F4', 1.5], ['F4', .5], ['A4', 1], ['C5', 1], ['D5', 3]] },
      { text: 'Maar ach, er ont-brak nog een bal,', notes: [['D5', 1], ['C5', 1.5], ['A4', .5], ['A4', 1], ['F4', 1], ['G4', 1.5], ['F4', .5], ['G4', 1]] },
      { text: 'dus zing ik nu voor jou!', notes: [['A4', 1], ['F4', 1.5], ['D4', .5], ['D4', 1], ['C4', 1], ['F4', 3]] },
    ],
  },
  {
    title: 'Ik Riep Bingo',
    tune: 'We Wish You a Merry Christmas',
    bpm: 138,
    bass: ['G2', 'C3', 'C3', 'C3', 'F2', 'F2', 'F2', 'D3', 'D3', 'D3', 'G2', 'G2', 'G2', 'C3', 'C3', 'C3', 'F2', 'F2', 'F2', 'G2', 'G2', 'C3', 'C3', 'C3'],
    lines: [
      { text: 'Ik riep bin-go, maar het was vals,', notes: [['G4', 1], ['C5', 1], ['C5', .5], ['D5', .5], ['C5', .5], ['B4', .5], ['A4', 1], ['A4', 1]] },
      { text: 'dus sta ik hier nu te zin-gen,', notes: [['A4', 1], ['D5', 1], ['D5', .5], ['E5', .5], ['D5', .5], ['C5', .5], ['B4', 1], ['G4', 1]] },
      { text: 'en ie-der-een lacht me nu uit,', notes: [['G4', 1], ['E5', 1], ['E5', .5], ['F5', .5], ['E5', .5], ['D5', .5], ['C5', 1], ['A4', 1]] },
      { text: 'en proost op een goed jaar!', notes: [['G4', .5], ['G4', .5], ['A4', 1], ['D5', 1], ['B4', 1], ['C5', 3]] },
    ],
  },
];

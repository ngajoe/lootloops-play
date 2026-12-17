// Paths share the 32-unit grid in GLYPH_ICONS.svg. Keep the saved action keys
// independent of display names and of which specialties can currently roll.
export const GLYPHS = {
  sword: { label:'Sneak', color:'#ffab68', path:'M16 1L31 16L16 31L1 16Z' },
  sprint: { label:'Rush', color:'#58e1bb', path:'M3 1H29V4H3Z M5 6H27L18 16L27 26H5L14 16Z M3 28H29V31H3Z' },
  exfil: { label:'Exfil', color:'#82aaff', path:'M3 31V14a13 13 0 0 1 26 0V31Z', inset:'M7 31V14a9 9 0 0 1 18 0V31Z' },
  riposte: { label:'Riposte', color:'#ff6859', path:'M1 4L4 1L9 6L6 9Z M28 1L31 4L26 9L23 6Z M31 28L28 31L23 26L26 23Z M4 31L1 28L6 23L9 26Z M16 2L30 16L16 30L2 16Z' },
  distract: { label:'Distract', color:'#ff869e', path:'M16 0L26 16L16 32L6 16Z M7 5L10 7L4 16L10 25L7 27L0 16Z M25 5L22 7L28 16L22 25L25 27L32 16Z' },
  swipe: { label:'Swipe', color:'#ffda59', path:'M16 1a15 15 0 1 0 0 30a15 15 0 1 0 0-30Z M16 5a11 11 0 1 0 0 22a11 11 0 1 0 0-22Z M16 7L25 16L16 25L7 16Z' },
  focus: { label:'Focus', unit:'%', color:'#59d5ff', path:'M2 8L16 1L30 8V14L16 7L2 14Z M2 16L16 9L30 16V22L16 15L2 22Z M2 24L16 17L30 24V30L16 23L2 30Z' },
  panache: { label:'Panache', unit:'%', color:'#b29aff', path:'M16 1C23 9 19 12 17.5 19H14.5C13 12 9 9 16 1Z M10 19C9 14 4 14 4 20C-5 10 10 3 12.5 19Z M22 19C23 14 28 14 28 20C37 10 22 3 19.5 19Z M7 20H25V23H7Z M12 24H20Q21 27 24 28Q20 30 18 27L16 31L14 27Q12 30 8 28Q11 27 12 24Z' },
  treasure: { label:'Treasure', color:'#fff0bd', path:'M16 1a15 15 0 1 0 0 30a15 15 0 1 0 0-30Z M16 4Q18 14 28 16Q18 18 16 28Q14 18 4 16Q14 14 16 4Z' },
  double: { label:'Doubler', color:'#c7a4f2', path:'M6 2H26L30 6V26L26 30H6L2 26V6Z' },
};

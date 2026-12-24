/**
 * The achievement hunt: things visitors can find. Each icon is drawn on an 8 x 8 grid.
 * A part of the site reports a find with: dispatchEvent(new CustomEvent('kb:find', { detail: id }))
 */
export const badges = [
  { id: 'particles', name: 'Stardust', hint: 'Tap the big name on the home page.', art: ['...#....', '...#....', '.#.#.#..', '..###...', '#######.', '..###...', '.#.#.#..', '...#....'] },
  { id: 'phone', name: 'Test driver', hint: 'Tap a glowing spot on one of the phones.', art: ['.######.', '.#....#.', '.#....#.', '.#.##.#.', '.#.##.#.', '.#....#.', '.#.##.#.', '.######.'] },
  { id: 'route', name: 'Traveller', hint: 'Walk the map to the end of the route.', art: ['.#......', '.#####..', '.######.', '.#####..', '.#......', '.#......', '.#......', '###.....'] },
  { id: 'terminal', name: 'Hacker', hint: 'Open terminal mode. Look in the footer, or press `.', art: ['########', '#......#', '#.#....#', '#..#...#', '#.#....#', '#...##.#', '#......#', '########'] },
  { id: 'game', name: 'Brick breaker', hint: 'Find the hidden game and score 100. The KB logo knows.', art: ['###.###.', '........', '.###.###', '........', '....#...', '........', '........', '.#####..'] },
  { id: 'jump', name: 'Shortcut', hint: 'Use the quick jump search.', art: ['....##..', '...##...', '..##....', '.######.', '...##...', '..##....', '.##.....', '.#......'] },
  { id: 'card', name: 'Collector', hint: 'Flip the certificate card and open the original.', art: ['.######.', '.#....#.', '.#.##.#.', '.#....#.', '.#.##.#.', '.#....#.', '.######.', '........'] },
  { id: 'theme', name: 'Light switch', hint: 'Change between dark and light.', art: ['..####..', '.##..#..', '###...#.', '###...#.', '###...#.', '###...#.', '.##..#..', '..####..'] },
] as const;

// Paleta fechada do Brasilenda (32 cores). Nenhum sprite usa cor fora daqui.
export const PALETTE = {
  ink0: '#fff7e6', ink1: '#e8dcc0', ink2: '#bfa98a', ink3: '#8a7460', ink4: '#5e4a3a', ink5: '#3a2a20', ink6: '#1b1410',
  pele1: '#f2c9a0', pele1s: '#d9a27a', pele2: '#c68a5e', pele2s: '#9c6440', pele3: '#7a4a2c', pele3s: '#553220',
  fogo0: '#ffb347', fogo1: '#e8572a', fogo2: '#a3281c',
  agua0: '#8fd3ff', agua1: '#3a86c8', agua2: '#1f4e8c',
  mata0: '#a6d96a', mata1: '#4f9a3a', mata2: '#2c5e2a',
  sol0: '#ffe066', sol1: '#f2b632', sol2: '#c8781e',
  lua0: '#d8c8ff', lua1: '#8a72c8', lua2: '#4b3b7a',
  rosa: '#f28aa8', turq: '#2bb3a3', mar: '#1f2a44',
};
// Cor do contorno de cada cor (o tom mais escuro da mesma família).
export const OUTLINE = {
  ink0: 'ink3', ink1: 'ink3', ink2: 'ink4', ink3: 'ink5', ink4: 'ink6', ink5: 'ink6', ink6: 'ink6',
  pele1: 'pele2s', pele1s: 'pele2s', pele2: 'pele3s', pele2s: 'pele3s', pele3: 'ink6', pele3s: 'ink6',
  fogo0: 'fogo2', fogo1: 'fogo2', fogo2: 'ink5', agua0: 'agua2', agua1: 'agua2', agua2: 'mar',
  mata0: 'mata2', mata1: 'mata2', mata2: 'ink6', sol0: 'sol2', sol1: 'sol2', sol2: 'ink5',
  lua0: 'lua2', lua1: 'lua2', lua2: 'ink6', rosa: 'fogo2', turq: 'mata2', mar: 'ink6',
};

// Los lugares. `piezas` son del SGX Almacén: [id, x, y, z, giro en grados, escala]. Cubierta y suelo van en y = -5.
export const LUGARES = [
  { id: 'cubierta', nombre: 'Mar abierto', nota: 'La cubierta del barco, a pleno sol', paleta: 'Cielo', cielo: ['#1553b8', '#4aa3ee', '#d3f0fb'], mar: ['#0b3f86', '#1b86c4', '#7fdcea'], nubes: ['#ffffff', '#b9cdf0', '#7f93cf'], sol: '#fff6dc', borde: '#fff', posSol: [-14, 22, 16], room: '#1fc8ff', cumulo: 1,
    piezas: [['canon', -7.8, -5, -7.2, 200, 1.9], ['canon', 7.6, -5, -7.2, 160, 1.9], ['balas', -5.4, -5, -6.9, 0, 2.6], ['cotorra', 5.2, -1.95, -8.4, 30, 5]] },
  { id: 'puerto', nombre: 'El puerto', nota: 'Atardecer, faro y barcos fondeados', paleta: 'Alba', cielo: ['#3a2f7d', '#d9607e', '#ffc27a'], mar: ['#3a2a6b', '#a4557f', '#ffb27a'], nubes: ['#ffd9a0', '#e07f8f', '#6f4a90'], sol: '#fff0c0', borde: '#fff', posSol: [16, 12, 10], room: '#5fd8ff', cumulo: 0.85,
    piezas: [['faro', 19, -6.4, -26, -25, 1], ['fragata', -20, -7, -44, 25, 0.75], ['farol-en-poste', -9.5, -5, -6.4, 40, 1.9], ['farol-en-poste', 9.5, -5, -6.4, -40, 1.9], ['yola', -14.5, -7.1, -10, 70, 1.5], ['cajon', 7.2, -5, -6.8, 20, 1.6], ['red-monton', -6.8, -5, -6.8, 0, 1.8]] },
  { id: 'cueva', nombre: 'La cueva', nota: 'Donde está enterrado el botín', paleta: 'Taller', cielo: ['#060a1c', '#0c1c38', '#0e4d5e'], mar: ['#04293f', '#0b6f7a', '#48d6c8'], nubes: ['#24325a', '#14203f', '#0d1430'], sol: '#ffd48a', borde: '#fff', posSol: [2, 20, 12], room: '#7fe9ff', oscuro: true, cumulo: 0,
    piezas: [['farol', -7.4, -5, -5.6, 0, 3.4], ['farol', 7.8, -5, -5.8, 0, 3.4]] },
  { id: 'gremio', nombre: 'El Gremio', nota: 'Los seis pilares de SGX en alta mar', paleta: 'Voltio', cielo: ['#060b1f', '#152c5c', '#2f6f9f'], mar: ['#061230', '#14407a', '#59c8e8'], nubes: ['#7f9fd0', '#33508c', '#141f4a'], sol: '#e8f4ff', borde: '#fff', posSol: [-8, 20, 14], room: '#00ddff', oscuro: true, cumulo: 0.45,
    piezas: [['farol-en-poste', -9.4, -5, -4.6, 40, 1.9], ['farol-en-poste', 9.4, -5, -4.6, -40, 1.9]] },
  { id: 'monte', nombre: 'Costa adentro', nota: 'De noche, con cucubanos', paleta: 'Voltio', cielo: ['#080f33', '#1f3f8f', '#4a8fc4'], mar: ['#0a1c4a', '#1f4f96', '#7fb8e8'], nubes: ['#a9bcd8', '#4a66a8', '#22306f'], sol: '#eef4ff', borde: '#fff', posSol: [-12, 18, 14], room: '#7fe9ff', oscuro: true, cucubanos: true, cumulo: 0.7,
    piezas: [['bohio-campesino', -13, -5, -12, 38, 1.5], ['platano-liviano', -6.8, -5, -10, 20, 1.35], ['farol-en-poste', -8, -5, -5.6, 60, 1.8], ['farol-en-poste', 8.8, -5, -5.8, -60, 1.8]] },
];

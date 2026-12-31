// Los lugares donde pasa todo, armados con piezas del SGX Almacén. El piso está en y = -5; 1 metro ≈ 1 unidad.
// [id, x, z, giro en grados, escala]
export const LUGARES = [
  { id: 'campo', nombre: 'El campo', nota: 'Bohío, plátano y cordillera de noche', cielo: ['#04060d', '#0b1d38', '#0c4a63'],
    piezas: [['bohio-campesino', -12.5, -11, 38, 1.5], ['platano-liviano', -6.6, -9.5, 20, 1.35], ['platano-liviano', 15.5, -9, 200, 1.5], ['flamboyan-liviano', 11.5, -15, 60, 1.15], ['palma-liviana-1', -18, -8, 10, 1.1], ['farol-en-poste', -7.8, -5.2, 60, 1.7], ['farol-en-poste', 8.8, -5.6, -60, 1.7]] },
  { id: 'barrio', nombre: 'El barrio', nota: 'Casa criolla, dominó y letrero', cielo: ['#07060f', '#1a1836', '#6a3b2a'],
    piezas: [['criolla-balcon', -12.5, -13, 32, 1.05], ['criolla-dos-aguas', 13, -14, -34, 1.05], ['flamboyan-liviano', 2, -20, 10, 1.1], ['letrero-wepa', 0, -13, 0, 1.6], ['mesa-domino', -9.4, -4.2, 15, 2], ['farol-kerosen-en-poste', 8.6, -5.4, -50, 1.7]] },
  { id: 'costa', nombre: 'La costa', nota: 'Faro, yola y palmas', cielo: ['#03060d', '#08263d', '#127a84'],
    piezas: [['faro', 13, -19, -20, 0.95], ['yola', -10.5, -6.5, 35, 1.5], ['palma-liviana-1', -15, -12, 0, 1.2], ['palma-liviana-2', 8.8, -10, 120, 0.95], ['uva-playa-1', -19, -7, 0, 1.4], ['garita', -6, -17, 20, 1.3]] },
];

// Mesas servidas: combinaciones listas de un toque. Los ids son piezas nuestras hechas en código (pi-…), del SGX Almacén (a-…) o del estante de fans (op-…).
export const MESAS = [
  { id: 'botin', nombre: 'El botín', nota: 'Cofre, calavera, timón, barco y bomba', piezas: [['pi-cofre'], ['pi-timon'], ['pi-calavera'], ['pi-bomba'], ['pi-barco']] },
  { id: 'abordaje', nombre: 'Al abordaje', nota: 'Bandera negra, cañón, ancla y ron', piezas: [['pi-bandera'], ['a-canon', 'Cañón'], ['pi-centella'], ['pi-barril'], ['pi-ancla']] },
  { id: 'rumbo', nombre: 'Rumbo al tesoro', nota: 'Mapa, brújula, catalejo e isla', piezas: [['pi-mapa'], ['pi-brujula'], ['pi-isla'], ['pi-catalejo'], ['pi-botella']] },
  { id: 'costa', nombre: 'Costa de aquí', nota: 'Garita, faro, fragata, yola y cotorra', piezas: [['a-garita', 'Garita'], ['a-fragata', 'Fragata'], ['a-faro', 'Faro'], ['a-yola', 'Yola'], ['a-cotorra', 'Cotorra']] },
  { id: 'frutas', nombre: 'Tus frutas', nota: 'Las tres del estante de fans', piezas: [['op-gomu'], ['op-ope'], ['op-mera']] },
  { id: 'carnaval', nombre: 'Carnaval', nota: 'Caretas de Ponce y de Loíza', piezas: [['a-careta-iguaca', 'Dragón de la iguaca'], ['a-careta-coqui', 'Higüera del coquí'], ['a-careta-loiza', 'Careta de Loíza'], ['a-careta-juey', 'Coco del juey'], ['a-careta-gallo', 'Dragón del gallo']] },
  { id: 'futuro', nombre: 'Jíbaro futurista', nota: 'Coquí jet, engranajes y machete', piezas: [['a-coqui-jet', 'Coquí jet'], ['a-engranajes', 'Tren de engranajes'], ['a-careta-highbot', 'Careta del Highbot'], ['a-nucleo', 'Núcleo de energía'], ['a-cuatro-luz', 'Cuatro de luz']] },
];

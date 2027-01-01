// Mesas servidas: combinaciones listas de un toque. Los ids son piezas nuestras (pi-…), del Gremio (sx-…), del SGX Almacén (a-…) o del estante de fans (op-…).
export const MESAS = [
  { id: 'mezcla', nombre: 'De todo un poco', nota: 'Tus tres frutas, La Remendada y el cofre', piezas: [['op-gomu'], ['pi-cofre'], ['op-ope'], ['pi-calavera'], ['op-mera']] },
  { id: 'botin', nombre: 'El botín', nota: 'Cofre, calavera, timón, barco y bomba', piezas: [['pi-cofre'], ['pi-timon'], ['pi-calavera'], ['pi-bomba'], ['pi-barco']] },
  { id: 'abordaje', nombre: 'Al abordaje', nota: 'Bandera negra, cañón, ancla y ron', piezas: [['pi-bandera'], ['a-canon', 'Cañón'], ['pi-centella'], ['pi-barril'], ['pi-ancla']] },
  { id: 'rumbo', nombre: 'Rumbo al tesoro', nota: 'Mapa, brújula, catalejo e isla', piezas: [['pi-mapa'], ['pi-brujula'], ['pi-isla'], ['pi-catalejo'], ['pi-botella']] },
  { id: 'costa', nombre: 'Costa de aquí', nota: 'Garita, faro, fragata, yola y cotorra', piezas: [['a-garita', 'Garita'], ['a-fragata', 'Fragata'], ['a-faro', 'Faro'], ['a-yola', 'Yola'], ['a-cotorra', 'Cotorra']] },
  { id: 'frutas', nombre: 'Tus frutas', nota: 'Gomu, Ope y Mera', piezas: [['op-gomu'], ['op-ope'], ['op-mera']] },
  { id: 'pilares', nombre: 'Los seis pilares', nota: 'Story, Showcase, Spark, Stage, System y Synthesize', piezas: ['story', 'showcase', 'spark', 'stage', 'system', 'synthesize'].map((p) => [`sx-pillar-${p}`]) },
  { id: 'highbot', nombre: 'Escuadrón Highbot', nota: 'Highbot, drone, bola, llave y los escudos', piezas: [['sx-high-wrench'], ['sx-apex-drone'], ['sx-highbot'], ['sx-high-vibes-ball'], ['sx-sgx-icon'], ['sx-sgx-guild']] },
  { id: 'gremio', nombre: 'Frutas y pilares', nota: 'La mesa de la versión anterior', piezas: [['op-gomu'], ['sx-pillar-spark'], ['op-ope'], ['sx-pillar-stage'], ['op-mera'], ['sx-pillar-synthesize']] },
  { id: 'jibara', nombre: 'Mesa jíbara', nota: 'Lo criollo con la fruta en el medio', piezas: [['a-careta-gallo', 'Dragón del gallo'], ['a-piragua-sirope', 'Piragua de frambuesa y mango'], ['op-ope'], ['a-coqui', 'Coquí'], ['a-pilon', 'Pilón']] },
  { id: 'cocina', nombre: 'La cocina de abuela', nota: 'Pilón, caldero, café y pique', piezas: [['a-caldero', 'Caldero'], ['a-racimo-platanos', 'Racimo de plátanos'], ['a-pilon', 'Pilón'], ['a-taza-cafe', 'Taza de café'], ['a-pique', 'Pique criollo']] },
  { id: 'musica', nombre: 'Parranda', nota: 'Cuatro, tiple, barril y pandereta', piezas: [['a-cuatro', 'Cuatro'], ['a-pandereta', 'Pandereta'], ['a-tiple', 'Tiple'], ['a-adorno-maraca', 'Maraca']] },
  { id: 'cemies', nombre: 'Cemíes', nota: 'Los del creador de Brawlrikua', piezas: [['a-cemi-candela', 'Cemí de CANDELA'], ['a-cemi-highbot', 'Cemí del Highbot'], ['a-cemi-marejada', 'Cemí de MAREJADA'], ['a-cemi-tres-puntas', 'Cemí de tres puntas'], ['a-cemi-vendaval', 'Cemí de VENDAVAL']] },
  { id: 'carnaval', nombre: 'Carnaval', nota: 'Caretas de Ponce y de Loíza', piezas: [['a-careta-iguaca', 'Dragón de la iguaca'], ['a-careta-coqui', 'Higüera del coquí'], ['a-careta-loiza', 'Careta de Loíza'], ['a-careta-juey', 'Coco del juey'], ['a-careta-gallo', 'Dragón del gallo']] },
  { id: 'futuro', nombre: 'Jíbaro futurista', nota: 'Coquí jet, engranajes y machete', piezas: [['a-coqui-jet', 'Coquí jet'], ['a-engranajes', 'Tren de engranajes'], ['a-careta-highbot', 'Careta del Highbot'], ['a-nucleo', 'Núcleo de energía'], ['a-cuatro-luz', 'Cuatro de luz']] },
];

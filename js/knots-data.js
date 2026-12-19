export const KNOTS = [
  {
    id: 'rapala',
    name: 'Nudo Rapala',
    subtitle: 'Bucle libre para señuelos y vinilos',
    bestFor: 'Minnows, crankbaits y jigs livianos que necesitan movimiento libre.',
    image: './assets/knots/rapala.jpg',
    legend: { main: 'Línea madre', accent: 'Punta móvil y flechas' },
    steps: [
      { title: '1. Nudo simple abierto', detail: 'Haz un nudo simple suelto a 12 cm de la punta sin apretarlo y acerca la punta al ojal del señuelo.' },
      { title: '2. Pasar por el ojal y volver', detail: 'Pasa la punta por el ojal formando el bucle y regrésala por el centro del nudo simple abierto.' },
      { title: '3. Dar 3 a 4 vueltas y regresar', detail: 'Enrolla la punta 3 a 4 veces sobre la línea madre, vuelve por el nudo simple y pásala por el bucle superior recién formado.' },
      { title: '4. Humedecer, ceñir y cortar', detail: 'Moja bien la línea, tira suave hasta asentar las vueltas dejando el bucle móvil junto al ojal y corta el sobrante.' }
    ]
  },
  {
    id: 'palomar',
    name: 'Nudo Palomar',
    subtitle: 'Máxima resistencia en multifilamento y mono',
    bestFor: 'Anzuelos, destorcedores, snaps y cabezas plomadas.',
    image: './assets/knots/palomar.jpg',
    legend: { main: 'Línea madre', accent: 'Línea doble y dirección' },
    steps: [
      { title: '1. Doblar y pasar la gasa por el ojal', detail: 'Dobla unos 15 cm de línea formando una gasa cerrada y pásala completa por el ojal.' },
      { title: '2. Nudo simple con la línea doble', detail: 'Haz un nudo simple abierto arriba usando ambas hebras, dejando el anzuelo o snap colgando abajo.' },
      { title: '3. Pasar el anzuelo por la gasa', detail: 'Abre la gasa del extremo y pasa todo el anzuelo o snap a través de ella como indica la flecha.' },
      { title: '4. Mojar y apretar firme', detail: 'Humedece la línea, tira firme de la línea madre y la punta para asentar sobre el ojal y recorta el sobrante.' }
    ]
  },
  {
    id: 'clinch',
    name: 'Clínica mejorado',
    subtitle: 'Clásico rápido para monofilamento y fluorocarbono',
    bestFor: 'Cucharillas, moscas y snaps en monofilamento o fluorocarbono.',
    image: './assets/knots/clinch.jpg',
    legend: { main: 'Línea madre', accent: 'Punta móvil y flechas' },
    steps: [
      { title: '1. Pasar por el ojal y dar 5 vueltas', detail: 'Pasa la punta por el ojal y enróllala 5 veces sobre la línea principal dejando un hueco junto al ojal.' },
      { title: '2. Pasar por el hueco junto al ojal', detail: 'Lleva la punta hacia atrás por encima de las vueltas y métela por el hueco pegado al ojal.' },
      { title: '3. Bloquear por el gran bucle', detail: 'Sube la punta y pásala por el gran bucle recién formado sobre las vueltas para trabar el nudo.' },
      { title: '4. Humedecer y ceñir parejo', detail: 'Moja las espiras, deslízalas suavemente contra el ojal tirando de la línea madre y corta el sobrante.' }
    ]
  },
  {
    id: 'uni-doble',
    name: 'Unión Uni doble',
    subtitle: 'Empalme seguro de multifilamento con líder',
    bestFor: 'Unir línea trenzada con bajo de fluorocarbono o monofilamento.',
    image: './assets/knots/uni-doble.jpg',
    legend: { main: 'Multifilamento', accent: 'Líder (fluoro/mono)' },
    steps: [
      { title: '1. Superponer 20 cm ambas líneas', detail: 'Coloca el multifilamento y el líder en paralelo superpuestos unos 20 cm en sentidos opuestos.' },
      { title: '2. Nudo Uni con el líder', detail: 'Forma un bucle con el líder y da 4 a 5 vueltas dentro del bucle abrazando ambas líneas; ciñe suave.' },
      { title: '3. Nudo Uni con el multifilamento', detail: 'Repite el mismo nudo en el lado opuesto con el multifilamento dando 5 a 6 vueltas; ciñe suave.' },
      { title: '4. Mojar y juntar al centro', detail: 'Humedece ambos nudos, tira en sentidos opuestos hasta que topen firme en el centro y corta las puntas.' }
    ]
  }
];

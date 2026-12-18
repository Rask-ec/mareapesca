export const SPECIES = [
  {
    id: 'robalo',
    name: 'Róbalo',
    scientificName: 'Eleginops maclovinus',
    regimes: ['estuary'],
    tip: 'Activo en repunte de marea con agua levemente oxigenada; señuelos plateados o carnada natural.'
  },
  {
    id: 'corvina',
    name: 'Corvina',
    scientificName: 'Cilus gilberti',
    regimes: ['estuary'],
    tip: 'Prefiere desembocaduras y pozones profundos en marea subiendo con oleaje moderado.'
  },
  {
    id: 'lenguado',
    name: 'Lenguado',
    scientificName: 'Paralichthys microps',
    regimes: ['estuary'],
    tip: 'Se embosca en bancos arenosos; trabaja vinilos lentos pegados al fondo.'
  },
  {
    id: 'pejerrey',
    name: 'Pejerrey chileno',
    scientificName: 'Basilichthys australis',
    regimes: ['estuary', 'inland'],
    tip: 'Frecuenta remansos claros y corrientes suaves al amanecer y atardecer.'
  },
  {
    id: 'trucha-arcoiris',
    name: 'Trucha arcoíris',
    scientificName: 'Oncorhynchus mykiss',
    regimes: ['inland'],
    tip: 'Rinde mejor con agua clara a templada-fría, presión estable y deriva natural.'
  },
  {
    id: 'trucha-cafe',
    name: 'Trucha café',
    scientificName: 'Salmo trutta',
    regimes: ['inland'],
    tip: 'Caza con poca luz bajo estructuras y pozones sombríos; sensible a la turbidez fuerte.'
  },
  {
    id: 'carpa',
    name: 'Carpa común',
    scientificName: 'Cyprinus carpio',
    regimes: ['inland'],
    tip: 'Tolera aguas más templadas y lentas en sectores bajos y medios del río.'
  },
  {
    id: 'bagre',
    name: 'Bagre',
    scientificName: 'Trichomycterus areolatus',
    regimes: ['inland'],
    tip: 'Presente bajo bolones en corrientes limpias y lechos de gravilla.'
  }
];

export const RIVERS = [
  {
    id: 'biobio-desembocadura',
    name: 'Desembocadura Río Biobío',
    region: 'Biobío',
    commune: 'Hualpén / San Pedro de la Paz',
    regime: 'estuary',
    lat: -36.8147,
    lng: -73.1758,
    tidalPhaseOffsetMin: 0,
    referenceNote: 'Sector estuarino sujeto a marea armónica de referencia.',
    speciesIds: ['robalo', 'corvina', 'lenguado', 'pejerrey']
  },
  {
    id: 'biobio-gomero',
    name: 'Río Biobío — Gomero',
    region: 'Biobío',
    commune: 'Hualqui',
    regime: 'inland',
    lat: -37.0439,
    lng: -72.9278,
    tidalPhaseOffsetMin: 0,
    referenceNote: 'Tramo interior sin influencia de marea; depende de lluvia y turbidez.',
    speciesIds: ['pejerrey', 'carpa', 'trucha-arcoiris', 'bagre']
  },
  {
    id: 'biobio-angostura',
    name: 'Río Biobío — Santa Bárbara / Angostura',
    region: 'Biobío',
    commune: 'Santa Bárbara',
    regime: 'inland',
    lat: -37.685,
    lng: -71.93,
    tidalPhaseOffsetMin: 0,
    referenceNote: 'Valle precordillerano; atento a variación de caudal y viento vespertino.',
    speciesIds: ['trucha-arcoiris', 'trucha-cafe', 'pejerrey']
  },
  {
    id: 'alto-biobio-ralco',
    name: 'Alto Biobío — Sector Ralco',
    region: 'Biobío',
    commune: 'Alto Biobío',
    regime: 'inland',
    lat: -37.8906,
    lng: -71.6131,
    tidalPhaseOffsetMin: 0,
    referenceNote: 'Río de montaña sin marea; frío y muy sensible a tormentas en cordillera.',
    speciesIds: ['trucha-arcoiris', 'trucha-cafe', 'bagre']
  },
  {
    id: 'lebu-desembocadura',
    name: 'Desembocadura Río Lebu',
    region: 'Biobío',
    commune: 'Lebu',
    regime: 'estuary',
    lat: -37.6061,
    lng: -73.6583,
    tidalPhaseOffsetMin: 18,
    referenceNote: 'Estuario costero expuesto al viento sur-oeste.',
    speciesIds: ['robalo', 'corvina', 'lenguado', 'pejerrey']
  },
  {
    id: 'itata-desembocadura',
    name: 'Desembocadura Río Itata (Vegas de Itata)',
    region: 'Ñuble',
    commune: 'Coelemu',
    regime: 'estuary',
    lat: -36.3867,
    lng: -72.8617,
    tidalPhaseOffsetMin: -12,
    referenceNote: 'Desembocadura arenosa con mezcla estuarina y pozones móviles.',
    speciesIds: ['robalo', 'lenguado', 'corvina', 'pejerrey']
  },
  {
    id: 'itata-nipas',
    name: 'Río Itata — Puente Ñipas',
    region: 'Ñuble',
    commune: 'Ránquil',
    regime: 'inland',
    lat: -36.6083,
    lng: -72.5236,
    tidalPhaseOffsetMin: 0,
    referenceNote: 'Tramo interior amplio de corriente media.',
    speciesIds: ['pejerrey', 'carpa', 'trucha-arcoiris', 'bagre']
  },
  {
    id: 'nuble-san-fabian',
    name: 'Río Ñuble — San Fabián de Alico',
    region: 'Ñuble',
    commune: 'San Fabián',
    regime: 'inland',
    lat: -36.5547,
    lng: -71.5511,
    tidalPhaseOffsetMin: 0,
    referenceNote: 'Cauce cordillerano de aguas claras y fondo de bolones.',
    speciesIds: ['trucha-arcoiris', 'trucha-cafe', 'bagre']
  }
];

export function getSpeciesForLocation(location) {
  const byId = new Map(SPECIES.map((s) => [s.id, s]));
  const ids = Array.isArray(location?.speciesIds) ? location.speciesIds : [];
  const matched = ids.map((id) => byId.get(id)).filter(Boolean);
  if (matched.length > 0) return matched;
  const regime = location?.regime === 'estuary' ? 'estuary' : 'inland';
  return SPECIES.filter((s) => s.regimes.includes(regime));
}
// Zona que ocupa el dibujo dentro de cada imagen cuadrada (en % del lienzo):
// [izquierda, arriba, derecha, abajo]. Medida sobre los PNG de Recursos.
// Sirve para que solo se pueda acariciar o soltar objetos sobre el Glob, no sobre el hueco vacío.
// Si se cambia una imagen, hay que volver a medirla.
export const ART_BOUNDS = {
  green: [[2.6, 36.3, 97.4, 95.9], [2.6, 1.9, 97.4, 95.9], [2.6, 36.3, 97.4, 95.9], [1.5, 24.1, 96.7, 98.5]],
  red: [[0.7, 36.3, 97.4, 95.9], [0.4, 17, 97.4, 95.9], [1.5, 16.7, 97.4, 95.9]],
  yellow: [[2.2, 9.3, 97.4, 95.9], [2.2, 9.3, 97.4, 95.9], [1.9, 9.3, 97.4, 95.9]],
  black: [[3.3, 38.1, 100, 98.9], [1.1, 9.3, 97.4, 95.9], [2.6, 17.8, 97.4, 95.9], [2.6, 8.9, 97.4, 95.9]],
  blue: [[2.6, 19.6, 97.4, 95.9], [2.6, 20.4, 97.4, 95.9], [2.6, 3.3, 97.4, 95.9]],
  white: [[15.2, 2.2, 86.7, 98.1], [2.6, 3, 97.8, 94.4], [0.7, 1.9, 97, 98.1]],
  gray: [[2.6, 28.1, 97.4, 95.9], [2.6, 35.9, 97.8, 95.9], [0.4, 24.4, 97.4, 95.9]],
  pink: [[2.6, 34.1, 97.4, 95.9], [4.4, 29.6, 97.4, 96.3], [0.7, 15.6, 97.4, 98.9]],
  orange: [[0.7, 13.3, 96.7, 86.3], [1.1, 29.6, 98.1, 94.4], [1.5, 19.6, 98.1, 94.8], [4.4, 2.2, 96.7, 94.4]],
  explosive: [[1.5, 10, 97.4, 85.9], [3.3, 0.7, 99.6, 93.7], [2.2, 38.9, 98.1, 99.6]],
  brown: [[17, 45.6, 85.6, 97.4], [2.6, 15.2, 97.4, 95.9], [10, 4.1, 94.1, 99.3]],
  marine: [[2.6, 22.6, 97.4, 95.9], [2.6, 12.2, 97.4, 95.9], [2.6, 16.7, 97.4, 95.9], [1.5, 7, 96.3, 94.8]],
  electric: [[9.3, 14.8, 94.8, 94.4], [3.7, 5.2, 96.3, 92.2], [3.7, 6.7, 99.3, 93.3]],
  garnet: [[2.6, 36.3, 97.4, 95.9], [2.6, 27, 97.4, 95.9], [2.6, 4.1, 98.9, 95.9]],
};

export function getArtBounds(glob) {
  const forms = ART_BOUNDS[glob.speciesId] ?? [];
  const bounds = forms[Math.min(glob.evolution ?? 0, forms.length - 1)] ?? [0, 0, 100, 100];
  return { left: bounds[0], top: bounds[1], right: bounds[2], bottom: bounds[3] };
}

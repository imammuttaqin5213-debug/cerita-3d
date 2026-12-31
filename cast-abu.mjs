// tokoh serial "Elemen Abu": Sari (abu), Bayu (api), Tirta (air), Rimba (daun), Mbah Wangi (tanah)
export const cast = {
  sariM: { id: 40, kulit: '#d9a070', rambut: '#1d140e', poni: 1, panjang: 1, kuncir: '#ff9a4a', baju: '#e3d3b0', lengan: '#e3d3b0', celana: '#6b4f3a', mata: '#5a3a1e', skala: 0.95 },
  sari: { id: 41, elemen: 'abu', kulit: '#d9a070', skala: 0.95 },
  bayu: { id: 42, elemen: 'api', kulit: '#c98f63', rambut: '#2a1208' },
  tirta: { id: 43, elemen: 'air', kulit: '#e6b18a', rambut: '#1a5fb8', skala: 0.96 },
  rimba: { id: 44, elemen: 'daun', kulit: '#b98660', skala: 0.97 },
  wangi: { id: 45, elemen: 'tanah', kulit: '#b98660', rambut: '#e9e6df', keriput: 1, brow: '#dedad2', skala: 0.92 },
  lurah: { id: 46, kulit: '#c98f63', rambut: '#15100c', peci: '#14161c', baju: '#3f6d4a', lengan: '#3f6d4a', kancing: '#d9c79a', celana: '#2d2f36', kumis: '#1b130d' },
  w1: { id: 47, kulit: '#c98f63', rambut: '#2a1a10', baju: '#8a5a30', lengan: '#8a5a30', celana: '#3a3f33' },
  w2: { id: 48, kulit: '#e0aa82', rambut: '#1b120c', panjang: 1, baju: '#b85c86', lengan: '#b85c86', celana: '#5a3e6b', skala: 0.96 },
  w3: { id: 49, kulit: '#d8a175', rambut: '#15100c', baju: '#2f6fd1', lengan: '#2f6fd1', celana: '#2d3448', kumis: '#1b130d' },
};
// posisi kerumunan di alun-alun (Batu Elemen di 0, 0, -1.5)
export const kerumunan = (f = 'netral', pose) => ({
  lurah: { p: [-2.3, 0, 1.4], r: 150, f, pose }, wangi: { p: [2.4, 0, 1.6], r: -150, f }, bayu: { p: [-1.3, 0, 3.3], r: 168, f, pose }, tirta: { p: [1.2, 0, 3.4], r: 192, f, pose },
  rimba: { p: [2.8, 0, 3.7], r: 200, f, pose }, w1: { p: [-3.4, 0, 3.5], r: 158, f, pose }, w2: { p: [3.9, 0, 2.9], r: 212, f, pose }, w3: { p: [0.1, 0, 4.8], r: 180, f, pose },
});

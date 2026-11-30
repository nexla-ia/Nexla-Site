// ═══════════════════════════════════════════════════════════════════
// Nexla Academy — local aproximado de quem está entrando (para o histórico de acessos em Meu perfil).
//
// A própria Vercel informa a cidade e o estado pela internet da pessoa (cabeçalhos x-vercel-ip-*).
// Não chama nenhum serviço de fora e não guarda nada: só devolve, ex.: { "local": "Porto Velho, RO" }.
// É aproximado: em internet de celular pode aparecer a cidade da operadora.
// ═══════════════════════════════════════════════════════════════════
const ler = (req, nome) => {
  const v = req.headers[nome];
  if (typeof v !== 'string' || !v) return '';
  try { return decodeURIComponent(v).slice(0, 60); } catch { return v.slice(0, 60); }
};

export default function handler(req, res) {
  const cidade = ler(req, 'x-vercel-ip-city');
  const estado = ler(req, 'x-vercel-ip-country-region');
  const pais = ler(req, 'x-vercel-ip-country');
  const partes = pais && pais !== 'BR'
    ? [cidade, pais]                     // fora do Brasil: cidade e país
    : [cidade, estado];                  // no Brasil: cidade e estado
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ local: partes.filter(Boolean).join(', ') });
}

/* ─── Constantes da home ─────────────────────────────────────────── */

/* WhatsApp comercial da Nexla. Conferir se abre a conversa certa (o número está sem o 9 na frente). */
export const WHATS_COMERCIAL = '556999300101';

/* Link do WhatsApp com a mensagem já escrita (cada botão manda um texto diferente) */
export const whats = (texto: string) => `https://wa.me/${WHATS_COMERCIAL}?text=${encodeURIComponent(texto)}`;

export const MSG = {
  topo: 'Quero saber da IA no WhatsApp',
  calculadora: 'Fiz a conta no site e quero recuperar esses clientes',
  clinisac: 'CliniSac',
  advosac: 'AdvoSac',
  nexsac: 'NexSAC',
  contato: 'Quero saber da IA no WhatsApp',
} as const;

export const LOGO = '/ChatGPT_Image_17_de_mar._de_2026,_10_56_43.png';

/* Entrada das seções: sobe com fade quando entra na tela, filhos com 80 ms entre si */
export const ease = [0.16, 1, 0.3, 1] as const;
export const naTela = { once: true, margin: '-80px' } as const;
export const grupo = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } };
export const sobe = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease } },
};

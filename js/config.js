/* Configuração da plataforma Serafim Mídia.
   Preenche estes campos seguindo o ficheiro plataforma/PASSO-A-PASSO.txt.
   Enquanto supabaseUrl estiver vazio, o site funciona como site normal (sem contas nem compras). */
window.SERAFIM_CONFIG = {
  supabaseUrl: "https://eqjekpzbrcopzkopsozz.supabase.co",          // Ex.: https://abcdxyz.supabase.co
  supabaseKey: "sb_publishable_MO-eW6tphAwfPwlW2LYx8g_nkmz30Zs",          // chave "anon" ou "publishable" (pode ser pública)
  moeda: "MT",
  whatsapp: "258879373376",
  // Formas de pagamento mostradas ao aluno (número para onde ele paga)
  pagamentos: [
    { nome: "M-Pesa", numero: "845759159" },
    { nome: "e-Mola", numero: "879373376" }
  ]
};

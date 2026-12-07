// src/config/integrationGuide.js
// Conteúdo único do Guia de Integração: a aba da plataforma e o PDF usam este mesmo texto.
// Os percentuais e prazos vêm do sistema (buildGuide recebe rates e holdDays), então não divergem das regras reais.

const BAND_ROWS = [
  ["START", "Start", "R$ 600 a R$ 1.500 (o plano de entrada de R$ 500 também entra aqui)"],
  ["STANDARD", "Standard", "até R$ 3.500"],
  ["PRO", "Pro", "até R$ 7.000"],
  ["ENTERPRISE", "Enterprise", "acima de R$ 7.000"],
];

export const buildGuide = ({ rates, holdDays = 7, supportContact = "o canal de suporte informado pela Pulso Tech" } = {}) => {
  const rateTable = {
    head: ["Faixa da venda", "Valor total do projeto", "Bronze", "Prata", "Ouro"],
    rows: BAND_ROWS.map(([key, name, range]) => [
      name,
      range,
      ...[1, 2, 3].map((t) => (rates?.[key]?.[t] != null ? `${rates[key][t]}%` : "—")),
    ]),
  };

  return {
    title: "Guia de Integração do Consultor",
    subtitle: "Pulso Tech · Programa de parceiros SejaPulso",
    disclaimer:
      "Este guia explica como a plataforma funciona. Em caso de diferença, vale o contrato do programa.",
    sections: [
      {
        id: "programa",
        title: "1. Como o programa funciona",
        blocks: [
          { type: "p", text: "Você prospecta empresas, conversa com elas e fecha vendas de serviços de design, desenvolvimento, sistemas e web da Pulso Tech. A Pulso cobra o cliente e entrega o projeto. Você recebe uma comissão por cada pagamento que o cliente faz." },
          { type: "ul", items: [
            "Você faz: abordar, entender a necessidade, apresentar o cardápio e levar o cliente até o fechamento.",
            "A Pulso faz: validar a venda, emitir a cobrança, produzir e entregar o projeto.",
            "A plataforma faz: organiza seus leads, registra cada contato e calcula sua comissão automaticamente.",
          ] },
        ],
      },
      {
        id: "comecar",
        title: "2. Antes de começar",
        blocks: [
          { type: "ol", items: [
            "Leia o contrato na aba “Meu Contrato” e assine pelo link de assinatura. Com o contrato assinado, o Admin confirma e as reservas de leads são liberadas.",
            "Confira se sua chave PIX está correta. É nela que a comissão será paga. Para ajustar, fale com " + supportContact + ".",
            "Abra o “Cardápio de Serviços” para conhecer o que a Pulso vende, para quem oferecer e como oferecer.",
            "Veja os materiais de apoio e acompanhe o checklist de primeiros passos na Visão Geral.",
          ] },
        ],
      },
      {
        id: "leads",
        title: "3. Seus leads, do primeiro contato à reunião",
        blocks: [
          { type: "p", text: "Em “Verificação & Pool B2B” você reserva empresas da base central. Reservar significa que aquela empresa é sua enquanto você trabalhar o contato." },
          { type: "ul", items: [
            "Você pode ter até 20 leads ativos ao mesmo tempo.",
            "Depois de cada ligação ou mensagem, registre o resultado em “Meus Agendamentos”. Sem nenhum registro por 7 dias, o lead volta ao pool para outro consultor.",
            "Cliente sem interesse: o lead volta ao pool com carência de 90 dias antes de poder ser contatado de novo.",
            "Número inválido: marque o lead. O Admin corrige o telefone e ele volta ao pool.",
          ] },
          { type: "table", head: ["Resultado", "Quando usar", "O que acontece"], rows: [
            ["Não atendeu", "Ligou e ninguém atendeu", "Continua com você"],
            ["Número inválido", "Telefone errado ou inexistente", "O Admin corrige e o lead volta ao pool"],
            ["Retornar depois", "Pediram para ligar outro dia", "Você informa a data do retorno"],
            ["Contato realizado", "A conversa começou", "Continua com você"],
            ["Reunião agendada", "Briefing marcado", "Você informa data e hora"],
            ["Sem interesse", "A empresa recusou", "Informe o motivo; volta ao pool com carência de 90 dias"],
            ["Aguardando fechamento", "O cliente aceitou a proposta", "Abre o envio da venda para a Pulso"],
          ] },
        ],
      },
      {
        id: "abordagem",
        title: "4. Como abordar",
        blocks: [
          { type: "p", text: "A dica de abordagem gerada pela plataforma é um ponto de partida. Leia, adapte ao seu jeito e use o que fizer sentido para aquela empresa." },
          { type: "ol", items: [
            "Apresente-se em uma frase: quem você é e de qual empresa fala.",
            "Mostre que conhece o negócio dela (segmento, cidade, o que ela vende).",
            "Pergunte como ela é encontrada hoje por novos clientes e o que gostaria de melhorar.",
            "Relacione a necessidade a um item do cardápio, sem empurrar tudo de uma vez.",
            "Combine um próximo passo claro: uma conversa de briefing com data e hora.",
          ] },
        ],
      },
      {
        id: "fechamento",
        title: "5. Fechando a venda",
        blocks: [
          { type: "ol", items: [
            "Com a proposta aceita, marque o lead como “Aguardando fechamento” e envie a venda (pacote, valor combinado e observações do briefing).",
            "A Pulso valida os termos com o cliente e emite a cobrança do sinal, de 50% do valor.",
            "O cliente paga o sinal pela cobrança da Pulso. Esse pagamento conta como 1 venda para o seu nível do mês.",
            "A Pulso entrega o projeto e emite a cobrança do saldo, os outros 50%.",
          ] },
          { type: "note", text: "O pagamento do cliente é sempre feito na cobrança emitida pela Pulso Tech. Combinar pagamento por fora não faz parte do fluxo do programa; confira o que diz o contrato." },
        ],
      },
      {
        id: "ganhos",
        title: "6. Quanto você ganha",
        blocks: [
          { type: "p", text: "O percentual da comissão depende de dois fatores: o seu nível (Bronze, Prata ou Ouro) e a faixa de valor do projeto vendido." },
          { type: "table", head: rateTable.head, rows: rateTable.rows },
          { type: "ul", items: [
            "Nível Bronze: até 3 vendas no mês anterior. Prata: de 4 a 8. Ouro: 9 ou mais.",
            "Cada sinal pago é 1 venda. O pagamento do saldo não conta como nova venda.",
            "O nível muda a cada mês: as vendas de um mês definem o seu nível no mês seguinte.",
            "A comissão é calculada sobre o valor bruto pago pelo cliente em cada pagamento (sinal e saldo). As taxas de cobrança são custo da Pulso, não suas.",
            "O percentual fica travado no sinal: o saldo da mesma venda usa o mesmo percentual.",
          ] },
          { type: "note", text: "Exemplo: projeto de R$ 3.000 (faixa Standard) com você no nível Bronze. O sinal pago é de R$ 1.500, e a comissão é de 10% sobre esse valor: R$ 150. O saldo de R$ 1.500 gera outra comissão de R$ 150." },
        ],
      },
      {
        id: "pagamento",
        title: "7. Do pagamento do cliente ao seu PIX",
        blocks: [
          { type: "ol", items: [
            "O cliente paga e a comissão aparece na aba “Vendas & Notas Fiscais” como “em prazo de desistência”.",
            `Durante ${holdDays} dias a comissão aguarda, para o caso de o cliente desistir ou pedir estorno.`,
            "Passado o prazo, você envia o link do seu documento de recebimento (nota ou recibo, conforme o contrato).",
            "O financeiro confere e aprova.",
            "A Pulso paga por PIX e marca a comissão como paga.",
          ] },
          { type: "p", text: "Você acompanha cada etapa na Visão Geral (saldo pendente, liberado e pago) e na aba de Vendas." },
        ],
      },
      {
        id: "duvidas",
        title: "8. Dúvidas frequentes",
        blocks: [
          { type: "faq", items: [
            { q: "Quando eu recebo?", a: `Depois que o cliente paga, o prazo de desistência de ${holdDays} dias passa, o documento é aprovado e a Pulso faz o PIX.` },
            { q: "E se o cliente desistir ou pedir estorno?", a: "Se isso acontecer antes de a comissão ser paga, ela é cancelada e a venda deixa de contar para o seu nível. Se acontecer depois do pagamento, o caso é tratado conforme o contrato." },
            { q: "O pagamento do saldo conta como outra venda?", a: "Não. O saldo gera uma comissão própria, mas não soma no contador de vendas do nível." },
            { q: "Quando meu nível muda?", a: "A cada virada de mês, com base nas vendas do mês que acabou." },
            { q: "Vendi o plano de entrada de R$ 500. Tem comissão?", a: "Sim. Ele entra na faixa Start, com o percentual do seu nível." },
            { q: "Reservei um lead e esqueci. O que acontece?", a: "Sem nenhum registro de contato por 7 dias, o lead volta ao pool para outro consultor." },
            { q: "A empresa disse que não tem interesse. Posso insistir depois?", a: "O lead volta ao pool e só pode ser contatado de novo depois de 90 dias." },
            { q: "O telefone do lead está errado.", a: "Marque “Número inválido”. O Admin corrige o telefone e o lead volta ao pool." },
            { q: "Quem cobra o cliente?", a: "A Pulso Tech, por uma cobrança emitida na plataforma de pagamentos. Você não recebe nem cobra o cliente." },
            { q: "A dica de abordagem da IA está genérica.", a: "Ela é só um ponto de partida. Use o cardápio e o que você descobriu na conversa para personalizar." },
            { q: "A plataforma não deixa reservar lead.", a: "Confira na aba “Meu Contrato” se o contrato já foi assinado e confirmado." },
            { q: "Com quem falo se tiver outra dúvida?", a: `Fale com ${supportContact}.` },
          ] },
        ],
      },
    ],
  };
};
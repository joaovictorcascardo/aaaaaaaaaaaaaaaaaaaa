package modulo2.interfaces.cafeteria;

public class CaixaCafeteria {

    public void cobrarPedido(String nomeItem, double valor, MeioPagamento meioPagamento) {
        if (meioPagamento == null) {
            System.out.println("Nenhum meio de pagamento selecionado.");
            return;
        }
        if (!valorPermitido(valor)) {
            return;
        }
        System.out.printf("Cobrando %s no valor de R$ %.2f via %s%n", nomeItem, valor, meioPagamento.getDescricao());
        meioPagamento.pagar(valor);
    }

    public void cobrarComAuditoria(String nomeItem, double valor, MeioPagamentoAuditavel pagamento) {
        if (pagamento == null) {
            System.out.println("Nenhum meio de pagamento selecionado.");
            return;
        }
        if (!valorPermitido(valor)) {
            return;
        }
        System.out.printf("Cobrando %s no valor de R$ %.2f via %s%n", nomeItem, valor, pagamento.getDescricao());
        pagamento.pagar(valor);
        System.out.println("Código da transação: " + pagamento.gerarCodigoTransacao());
    }

    private boolean valorPermitido(double valor) {
        if (valor < PoliticaCafeteria.VALOR_MINIMO_PEDIDO) {
            System.out.printf("Cobrança bloqueada: o valor mínimo do pedido no %s é R$ %.2f.%n",
                    PoliticaCafeteria.NOME_LOJA, PoliticaCafeteria.VALOR_MINIMO_PEDIDO);
            return false;
        }
        return true;
    }
}

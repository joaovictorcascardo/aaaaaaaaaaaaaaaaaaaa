package modulo2.interfaces.cafeteria;

import java.util.ArrayList;

public class Testes {
    public static void main(String[] args) {

        // Exercício 01 - Pix
        System.out.println("Exercício 01");
        Pix pix = new Pix("cafe@minhaloja.com");
        pix.pagar(18.5);
        pix.pagar(0);
        pix.pagar(-10);
        System.out.println();

        // Exercício 02 - CartaoCredito
        System.out.println("Exercício 02");
        CartaoCredito cartao = new CartaoCredito("Visa", 50.0);
        cartao.pagar(24.0);
        cartao.pagar(40.0);
        System.out.println();

        // Exercício 03 - Dinheiro e troco
        System.out.println("Exercício 03");
        Dinheiro dinheiro = new Dinheiro(30.0);
        dinheiro.pagar(12.5);
        Dinheiro dinheiroInsuficiente = new Dinheiro(10.0);
        dinheiroInsuficiente.pagar(12.5);
        System.out.println();

        // Exercício 04 - Fila de pagamentos
        System.out.println("Exercício 04");
        ArrayList<MeioPagamento> pagamentos = new ArrayList<>();
        if (pagamentos.isEmpty()) {
            System.out.println("Aviso: não há pagamentos na fila.");
        }
        pagamentos.add(pix);
        pagamentos.add(cartao);
        pagamentos.add(dinheiro);
        for (MeioPagamento mp : pagamentos) {
            System.out.println(mp.getDescricao());
            mp.pagar(15.0);
        }
        System.out.println();

        // Exercício 05 - CaixaCafeteria recebendo a interface
        System.out.println("Exercício 05");
        CaixaCafeteria caixa = new CaixaCafeteria();
        CartaoCredito cartaoMaster = new CartaoCredito("Master", 100.0);
        caixa.cobrarPedido("Espresso", 8.0, pix);
        caixa.cobrarPedido("Cappuccino", 12.0, cartaoMaster);
        caixa.cobrarPedido("Espresso", 8.0, null);
        System.out.println();

        // Exercício 06 - Auditavel
        System.out.println("Exercício 06");
        System.out.println(pix.gerarCodigoTransacao() + " | " + pix.getDataHoraRegistro());
        System.out.println(cartaoMaster.gerarCodigoTransacao() + " | " + cartaoMaster.getDataHoraRegistro());
        MeioPagamento pixComoPagamento = pix;
        Auditavel pixComoAuditavel = pix;
        System.out.println(pixComoPagamento.getDescricao());
        System.out.println(pixComoAuditavel.gerarCodigoTransacao());
        System.out.println();

        // Exercício 07 - MeioPagamentoAuditavel
        System.out.println("Exercício 07");
        caixa.cobrarComAuditoria("Latte", 14.0, cartaoMaster);
        MeioPagamentoAuditavel pixAuditavel = pix;
        pixAuditavel.pagar(10.0);
        System.out.println(pixAuditavel.gerarCodigoTransacao());
        System.out.println();

        // Exercício 08 - Método default exibirRecibo
        System.out.println("Exercício 08");
        pix.exibirRecibo(20.0);
        dinheiro.exibirRecibo(20.0);
        cartaoMaster.exibirRecibo(20.0);
        System.out.println();

        // Exercício 09 - Constantes em PoliticaCafeteria
        System.out.println("Exercício 09");
        caixa.cobrarPedido("Bala", 3.5, pix);
        caixa.cobrarPedido("Pão de queijo", 12.0, pix);
    }
}

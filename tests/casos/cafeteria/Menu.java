package modulo2.interfaces.cafeteria;

import java.util.Scanner;

public class Menu {
    private Scanner sc;
    private CaixaCafeteria caixa;
    private Pix pix;
    private CartaoCredito cartao;
    private MeioPagamento ultimoMeio;
    private double ultimoValor;

    public Menu(Scanner sc, CaixaCafeteria caixa, Pix pix, CartaoCredito cartao) {
        this.sc = sc;
        this.caixa = caixa;
        this.pix = pix;
        this.cartao = cartao;
    }

    public void iniciar() {
        System.out.println("Bem-vindo ao " + PoliticaCafeteria.NOME_LOJA);
        int opcao;
        do {
            exibirOpcoes();
            opcao = sc.nextInt();
            sc.nextLine();

            switch (opcao) {
                case 1:
                    menuPagar(pix);
                    break;
                case 2:
                    menuPagar(cartao);
                    break;
                case 3:
                    System.out.println("Digite o valor entregue pelo cliente:");
                    double valorEntregue = sc.nextDouble();
                    sc.nextLine();
                    menuPagar(new Dinheiro(valorEntregue));
                    break;
                case 4:
                    exibirUltimoRecibo();
                    break;
                case 0:
                    System.out.println("Caixa fechado. Até amanhã!");
                    break;
                default:
                    System.out.println("Opção inválida!");
            }
        } while (opcao != 0);
    }

    private void exibirOpcoes() {
        System.out.println("Escolha uma opção");
        System.out.println("1 - Pagar pedido via Pix");
        System.out.println("2 - Pagar pedido via Cartão de Crédito");
        System.out.println("3 - Pagar pedido via Dinheiro");
        System.out.println("4 - Exibir recibo do último valor informado");
        System.out.println("0 - Sair");
    }

    private void menuPagar(MeioPagamento meioPagamento) {
        System.out.println("Digite o nome do item:");
        String nomeItem = sc.nextLine();

        System.out.println("Digite o valor do pedido:");
        double valor = sc.nextDouble();
        sc.nextLine();

        caixa.cobrarPedido(nomeItem, valor, meioPagamento);
        ultimoMeio = meioPagamento;
        ultimoValor = valor;
    }

    private void exibirUltimoRecibo() {
        if (ultimoMeio == null) {
            System.out.println("Nenhum valor informado ainda.");
            return;
        }
        ultimoMeio.exibirRecibo(ultimoValor);
    }
}

package modulo2.interfaces.cafeteria;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

public class CartaoCredito implements MeioPagamentoAuditavel {
    private String bandeira;
    private double limiteDisponivel;
    private int numeroTransacao = 100;

    public CartaoCredito(String bandeira, double limiteDisponivel) {
        this.bandeira = bandeira;
        this.limiteDisponivel = limiteDisponivel;
    }

    @Override
    public void pagar(double valor) {
        if (valor <= 0) {
            System.out.println("Valor inválido para o cartão.");
            return;
        }
        if (valor > limiteDisponivel) {
            System.out.printf("Pagamento de R$ %.2f negado: limite insuficiente (disponível R$ %.2f).%n", valor, limiteDisponivel);
            return;
        }
        limiteDisponivel -= valor;
        numeroTransacao++;
        System.out.printf("Compra de R$ %.2f aprovada no cartão %s. Limite restante: R$ %.2f%n", valor, bandeira, limiteDisponivel);
    }

    @Override
    public String getDescricao() {
        return "Cartão de crédito (" + bandeira + ")";
    }

    @Override
    public String gerarCodigoTransacao() {
        return String.format("CRD-%03d", numeroTransacao);
    }

    @Override
    public String getDataHoraRegistro() {
        String dataHora = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
        return "Cartão registrado no caixa da cafeteria em " + dataHora;
    }

    @Override
    public void exibirRecibo(double valor) {
        MeioPagamentoAuditavel.super.exibirRecibo(valor);
        System.out.printf("Limite disponível: R$ %.2f%n", limiteDisponivel);
    }

    public double getLimiteDisponivel() {
        return limiteDisponivel;
    }
}

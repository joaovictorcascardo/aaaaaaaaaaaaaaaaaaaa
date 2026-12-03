package modulo2.interfaces.cafeteria;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

public class Pix implements MeioPagamentoAuditavel {
    private String chavePix;
    private int numeroTransacao;

    public Pix(String chavePix) {
        this.chavePix = chavePix;
    }

    @Override
    public void pagar(double valor) {
        if (valor <= 0) {
            System.out.println("Valor inválido para Pix.");
            return;
        }
        numeroTransacao++;
        System.out.printf("Pix de R$ %.2f enviado para a chave %s.%n", valor, chavePix);
    }

    @Override
    public String getDescricao() {
        return "Pix (" + chavePix + ")";
    }

    @Override
    public String gerarCodigoTransacao() {
        return String.format("PIX-%03d", numeroTransacao);
    }

    @Override
    public String getDataHoraRegistro() {
        String dataHora = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
        return "Pix registrado no caixa da cafeteria em " + dataHora;
    }
}

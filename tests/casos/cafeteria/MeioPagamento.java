package modulo2.interfaces.cafeteria;

public interface MeioPagamento {

    void pagar(double valor);

    String getDescricao();

    default void exibirRecibo(double valor) {
        System.out.println("--- RECIBO CAFETERIA --- Valor: R$ " + String.format("%.2f", valor));
    }
}

package modulo2.interfaces.cafeteria;

public class Dinheiro implements MeioPagamento {
    private double valorEntregue;

    public Dinheiro(double valorEntregue) {
        this.valorEntregue = valorEntregue;
    }

    @Override
    public void pagar(double valor) {
        if (valor <= 0) {
            System.out.println("Valor inválido para pagamento em dinheiro.");
            return;
        }
        if (valorEntregue < valor) {
            System.out.printf("Valor entregue de R$ %.2f é insuficiente para o pedido de R$ %.2f.%n", valorEntregue, valor);
            return;
        }
        System.out.printf("Pagamento de R$ %.2f em dinheiro confirmado.%n", valor);
        double troco = valorEntregue - valor;
        if (troco > 0) {
            System.out.printf("Troco: R$ %.2f%n", troco);
        }
    }

    @Override
    public String getDescricao() {
        return String.format("Dinheiro (R$ %.2f entregue)", valorEntregue);
    }
}

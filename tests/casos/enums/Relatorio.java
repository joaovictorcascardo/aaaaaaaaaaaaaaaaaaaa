public class Relatorio {
    public boolean pago(Pedido p) {
        return false;
    }

    public String rotulo() {
        return Status.PAGO.name();
    }
}

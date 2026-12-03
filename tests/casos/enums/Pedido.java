import java.util.*;
public class Pedido {
    private Status status = Status.ABERTO;
    private Categoria categoria;
    private List<Tamanho> tamanhos = new ArrayList<>();
    private Map<Status, String> historico = new EnumMap<>(Status.class);
    private Prioridade prioridade;

    public enum Prioridade { BAIXA, ALTA }

    public Pedido(Categoria categoria) {
        this.categoria = categoria;
        this.prioridade = Prioridade.BAIXA;
    }

    public double calcular(Operacao op, double a, double b) {
        switch (status) {
            case PAGO: return 0;
            default: return op.aplicar(a, b);
        }
    }

    public void pagar() { status = Status.PAGO; tamanhos.add(Tamanho.G); }
}

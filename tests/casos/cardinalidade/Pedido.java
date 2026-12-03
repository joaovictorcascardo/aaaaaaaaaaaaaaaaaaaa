import java.util.Optional;

class Item {}
class Cupom {}
class Endereco {}
class Cliente {}

public class Pedido {
    private Item[] itens;
    private Optional<Cupom> cupom = Optional.empty();
    private Endereco entrega;
    private Cliente cliente;

    public Pedido(Item[] itens, Cliente c) {
        this(itens, c, null);
    }

    public Pedido(Item[] itens, Cliente c, Endereco e) {
        this.itens = itens;
        this.cliente = c;
        this.entrega = e;
    }

    public boolean temEntrega() {
        return entrega != null;
    }
}

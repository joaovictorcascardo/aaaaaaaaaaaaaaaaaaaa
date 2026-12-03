import java.util.*;

class Produto {}

class Caixa<T> {
    private List<T> itens = new ArrayList<>();
    public void guardar(T item) { itens.add(item); }
}

public class Estoque {
    private Map<String, List<Produto>> porCategoria = new HashMap<>();
    private Caixa<Produto> caixa = new Caixa<>();

    public void adicionar(String categoria, Produto p) {
        porCategoria.computeIfAbsent(categoria, k -> new ArrayList<>()).add(p);
    }
}

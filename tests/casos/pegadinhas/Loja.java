import java.util.ArrayList;
import java.util.List;

interface Pagamento { void pagar(); }
class Pix implements Pagamento { public void pagar() {} }
class Cartao implements Pagamento { public void pagar() {} }
class Vendedor {}
class Produto {}

public class Loja {
    // private Vendedor vendedor = new Vendedor();   <- comentário não conta
    private Pagamento padrao = new Pix();
    private Vendedor gerente;
    private static int contador = 0;
    private List<Produto> vitrine = new ArrayList<>();
    private Endereco endereco = new Endereco();

    public static class Endereco {
        private String rua;
    }

    public Loja(Vendedor gerente) {
        this.gerente = gerente;
        System.out.println("new Produto() dentro de texto não conta");
    }

    public void trocarPagamento() {
        padrao = new Cartao();
    }

    public List<Produto> getVitrine() {
        return vitrine;
    }
}

import java.util.ArrayList;
import java.util.List;

class Motor {}
class Roda {}
class Banco {}
class Farol {}
class Estepe {}

public class Carro {
    private Motor motor = new Motor();
    private List<Roda> rodas = new ArrayList<>();
    private Banco banco;
    private Farol[] farois;
    private List<Estepe> estepes = new ArrayList<>();

    public Carro() {
        banco = new Banco();
        for (int i = 0; i < 4; i++) rodas.add(new Roda());
        farois = new Farol[2];
        farois[0] = new Farol();
        Estepe e = new Estepe();
        estepes.add(e);
    }
}

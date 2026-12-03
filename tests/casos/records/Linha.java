import java.util.List;

record Ponto(int x, int y) {}

public record Linha(Ponto inicio, Ponto fim) {
    public double tamanho() { return 0; }
}

record Poligono(List<Ponto> vertices) {}

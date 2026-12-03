public enum Operacao implements Calculo {
    SOMA("+") {
        @Override
        public double aplicar(double a, double b) { return a + b; }
    },
    SUBTRACAO("-") {
        @Override
        public double aplicar(double a, double b) { return a - b; }
    };

    private final String simbolo;

    Operacao(String simbolo) { this.simbolo = simbolo; }

    public String getSimbolo() { return simbolo; }

    public abstract double aplicar(double a, double b);
}

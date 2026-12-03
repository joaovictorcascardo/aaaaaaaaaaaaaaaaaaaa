public enum Categoria {
    BEBIDA(0.1), COMIDA(0.2);
    private final double taxa;
    private Tamanho padrao;
    Categoria(double taxa) { this.taxa = taxa; }
    public double getTaxa() { return taxa; }
    public static Categoria deNome(String n) { return valueOf(n.toUpperCase()); }
}

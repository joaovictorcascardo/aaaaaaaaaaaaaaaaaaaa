class Recibo {}

class Impressora {
    void imprimir(Recibo r) {}
}

class Log {
    static void registrar(String s) {}
}

public class Caixa {
    public Recibo fechar() {
        Log.registrar("fechando");
        return new Recibo();
    }

    public void imprimirTodos(Impressora imp, Recibo... recibos) {
        for (Recibo r : recibos) imp.imprimir(r);
    }
}

class Gerente {
    private Caixa caixa;
}

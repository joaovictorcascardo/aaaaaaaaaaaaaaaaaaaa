class Banco {}
class Conta {
    private Banco banco;
    Conta(Banco banco) { this.banco = banco; }
}
class Cliente {}
class Agencia {
    private Cliente cliente;
    Agencia(Cliente cliente) { this.cliente = cliente; }
}

public class Main {
    public static void main(String[] args) {
        Banco banco = new Banco();
        Conta conta = new Conta(banco);

        Cliente cliente = new Cliente();
        Agencia agencia = new Agencia(cliente);
        System.out.println(cliente);
    }
}

package modulo2.interfaces.cafeteria;

import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        CaixaCafeteria caixa = new CaixaCafeteria();
        Pix pix = new Pix("cafe@minhaloja.com");
        CartaoCredito cartao = new CartaoCredito("Visa", 50.0);

        Menu menu = new Menu(sc, caixa, pix, cartao);
        menu.iniciar();
    }
}

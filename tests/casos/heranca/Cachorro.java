interface Animal {
    void som();
}

interface Domestico extends Animal {}

abstract class Mamifero implements Animal {
    abstract int patas();
}

public class Cachorro extends Mamifero implements Domestico {
    public void som() {}
    int patas() { return 4; }
}

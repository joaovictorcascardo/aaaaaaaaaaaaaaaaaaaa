import java.util.ArrayList;
import java.util.List;

class Aluno {}
class Professor {}
class Sala {}

public class Turma {
    private List<Aluno> alunos = new ArrayList<>();
    private Professor professor;
    private Sala sala;

    public Turma(Professor professor) {
        this.professor = professor;
    }

    public void setSala(Sala sala) {
        this.sala = sala;
    }

    public void matricular(Aluno a) {
        alunos.add(a);
    }
}

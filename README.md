# Java → UML (Mermaid)

Gera **diagrama de classes UML** a partir de código Java, com as relações decididas por regras fixas lidas do código: herança, realização, composição, agregação, associação, dependência e cardinalidade.

Três formas de usar, todas com o mesmo leitor (`parser.js`):

| | Onde | Resultado |
|---|---|---|
| **Plugin IntelliJ** | botão direito na pasta → *Java UML* | `diagrama-uml.png` + `.mmd` + `.drawio` na pasta |
| **Extensão Chrome/Edge** | painel dentro do [Mermaid Live](https://mermaid.live) | diagrama injetado no editor |
| **Linha de comando** | `node cli/java-uml.js <pasta>` | `.png` + `.mmd` + `.drawio` |

## Regras

| No código | Relação | Mermaid |
|---|---|---|
| `extends` | Herança | `<\|--` |
| `implements` | Realização | `<\|..` |
| atributo criado com `new` dentro da classe (declaração, construtor ou `lista.add(new X())`) | Composição ◆ | `*--` |
| atributo que recebe objeto de fora (parâmetro de construtor/setter, `lista.add(parametro)`) | Agregação ◇ | `o--` |
| atributo do tipo enum, ou sem evidência | Associação | `-->` |
| tipo usado só dentro de métodos (parâmetro, retorno, variável local, `new`) | Dependência | `..>` |
| `List`, `Set`, `Map`, array, varargs | cardinalidade `1` → `0..*` | |

- Quando o código é ambíguo (cria **e** recebe de fora, ou o atributo nunca é preenchido), a relação vem marcada **CONFERIR** com o motivo.
- Sem modificador de acesso: atributo vira `-` e método vira `+` (use `--til` para o `~` de pacote da UML).
- Construtores ficam ocultos por padrão.
- Atributo único é `1` quando sempre tem valor (declaração ou todo construtor); é `0..1` quando começa vazio e é preenchido depois, recebe `null` ou o código testa `== null`.
- Enum: atributo de enum é associação (enum não é parte de ninguém); usar `Status.PAGO` num método é dependência.
- `record`: componentes viram agregação (vêm pelo construtor).
- Classes de teste (`Teste`, `Testes`, `*Test`, pasta `test/`) ficam fora do diagrama (`--com-testes` inclui).
- Dependência redundante é escondida só com prova: `Main` faz `Pix pix = new Pix()` e o `pix` só é usado em `new Menu(..., pix)`, e o `Menu` guarda o `Pix` → aparece só `Main ..> Menu`. Qualquer outro uso do `Pix` no `Main` mantém a seta (`--todas-dependencias` mostra todas).
- Getters/setters de interface ou abstratos nunca são escondidos pelo "sem getters" (fazem parte do contrato).

## Layout e .drawio

O desenho usa o layout **ELK** (camadas, setas em ângulo reto, menos cruzamentos). O `.drawio` sai com **as mesmas posições e o mesmo traçado de setas do PNG**, mas tudo editável: arrastar blocos, mudar cores, mexer nas setas. Abre no [draw.io](https://app.diagrams.net) (Arquivo → Abrir), no app desktop ou no IntelliJ com o plugin *Diagrams.net Integration*.

## Testes

`node tests/run.js` roda os casos de `tests/casos/`: cada pasta tem código Java com pegadinhas e um `esperado.txt` escrito à mão (uma relação por linha: tipo, de, para, cardinalidade, papel). Cobre composição, agregação, associação, dependência, herança, enums, records, genéricos, cardinalidade (`0..1`, `0..*`, construtor com `this(...)`) e um caso real (cafeteria). **O build do plugin não gera o jar se algum teste falhar.**

Achou um diagrama errado? Crie uma pasta em `tests/casos/` com o código e o `esperado.txt` certo, corrija até passar.

## Plugin IntelliJ

**Instalar:** Settings → Plugins → ⚙ → *Install Plugin from Disk...* → [`intellij-plugin/dist/java-uml-mermaid.jar`](intellij-plugin/dist/java-uml-mermaid.jar) → reiniciar.

**Requisitos:** IntelliJ 2022.3+, **Node.js 22+** e Chrome ou Edge instalados. O motor vai embutido no `.jar` e se extrai sozinho no primeiro uso.

**Usar:** botão direito numa pasta (ou `.java`) → **Java UML**:
- *Gerar UML (PNG + MMD)* — `Ctrl+Alt+Shift+U`
- *Gerar UML sem getters/setters*
- *Gerar UML com construtores*
- *Sem cor (tudo branco)* — liga/desliga; padrão é colorido

O aviso traz os botões **Abrir PNG**, **Abrir .mmd** e **Abrir .drawio**.

O PNG abre no editor e um aviso mostra o resumo e o que conferir.

**Compilar:** `sh intellij-plugin/build.sh` (usa as libs do IntelliJ instalado; defina `IDEA_HOME` e `JDK_HOME` se não forem achados).

## Extensão Chrome/Edge

1. `chrome://extensions` → ligar **Modo do desenvolvedor**
2. **Carregar sem compactação** → escolher a pasta raiz deste repositório
3. Clicar no ícone (abre o Mermaid Live) → **Escolher pasta com os .java** → **Gerar no Mermaid**

O painel explica por que escolheu cada relação. Para levar ao draw.io: **Copiar código** → *Arrange → Insert → Advanced → Mermaid*.

## Linha de comando

```
node cli/java-uml.js <pasta> [opções]

  --construtores      mostra construtores
  --sem-getters       oculta get/set/is
  --sem-dependencias  oculta dependências
  --sem-metodos       oculta métodos
  --sem-atributos     oculta atributos
  --sem-cor           branco com linhas pretas
  --com-testes        inclui classes de teste
  --todas-dependencias  mostra dependências redundantes
  --til               ~ para visibilidade de pacote
  --java              "Tipo nome" em vez de "nome: Tipo"
  --lado              esquerda → direita
  --so-mmd            não gera PNG
  --nome <arquivo>    nome base (padrão: diagrama-uml)
```

O PNG é desenhado pelo Chrome/Edge instalado, sem internet e sem dependências npm. Outro navegador: variável `JAVA_UML_BROWSER`. Layout antigo: `JAVA_UML_LAYOUT=dagre`.

## Estrutura

```
parser.js               leitor Java → relações → Mermaid (usado por tudo)
manifest.json, content.js, service-worker.js, icons/   extensão
cli/java-uml.js         motor de linha de comando (PNG + MMD + DRAWIO)
cli/drawio.js           gerador do .drawio
cli/vendor/mermaid.min.js   Mermaid 12 (MIT)
cli/vendor/elk/         layout ELK do Mermaid (MIT / EPL-2.0)
intellij-plugin/        código do plugin + build.sh + dist/*.jar
```

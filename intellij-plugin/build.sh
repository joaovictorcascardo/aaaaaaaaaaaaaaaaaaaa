#!/bin/sh
# Compila o plugin contra o IntelliJ instalado e gera dist/java-uml-mermaid.jar
# O motor (parser.js + cli/java-uml.js + Mermaid) vai embutido no jar.
set -e
# IDEA_HOME: pasta do IntelliJ instalado (usa as libs dele para compilar)
# JDK_HOME : JDK 17+ com javac e jar
IDEA="${IDEA_HOME:-$(ls -d "C:/Program Files/JetBrains/IntelliJ IDEA"* 2>/dev/null | sort | tail -1)}"
JDK="${JDK_HOME:-${JAVA_HOME:-$(ls -d "$HOME"/.jdks/*21* "$HOME"/.jdks/*17* 2>/dev/null | head -1)}}"
[ -d "$IDEA/lib" ] || { echo "Defina IDEA_HOME com a pasta do IntelliJ"; exit 1; }
[ -x "$JDK/bin/javac" ] || [ -x "$JDK/bin/javac.exe" ] || { echo "Defina JDK_HOME com um JDK 17+"; exit 1; }
cd "$(dirname "$0")"
# os testes do leitor travam o build: se algum caso errar, não sai jar
node ../tests/run.js || { echo "Testes falharam: jar NÃO gerado"; exit 1; }
rm -rf build dist stage && mkdir -p build/engine dist stage/cli/vendor
"$JDK/bin/javac" --release 17 -encoding UTF-8 -nowarn -cp "$IDEA/lib/*" -d build src/br/javauml/*.java
cp -r resources/* build/
# motor embutido
cp ../parser.js stage/
cp ../cli/java-uml.js ../cli/drawio.js ../cli/package.json stage/cli/
cp ../cli/vendor/mermaid.min.js stage/cli/vendor/
cp -r ../cli/vendor/elk stage/cli/vendor/
(cd stage && "$JDK/bin/jar" --create --no-manifest --file ../build/engine/engine.zip parser.js cli)
date +%Y%m%d%H%M%S > build/engine/engine.version
rm -rf stage
"$JDK/bin/jar" --create --file dist/java-uml-mermaid.jar -C build .
echo "OK: dist/java-uml-mermaid.jar"

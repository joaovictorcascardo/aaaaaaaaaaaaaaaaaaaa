package br.javauml;

import com.intellij.execution.configurations.GeneralCommandLine;
import com.intellij.execution.process.CapturingProcessHandler;
import com.intellij.execution.process.ProcessOutput;
import com.intellij.notification.Notification;
import com.intellij.notification.NotificationAction;
import com.intellij.notification.NotificationGroupManager;
import com.intellij.notification.NotificationType;
import com.intellij.openapi.actionSystem.ActionUpdateThread;
import com.intellij.openapi.actionSystem.AnAction;
import com.intellij.openapi.actionSystem.AnActionEvent;
import com.intellij.openapi.actionSystem.CommonDataKeys;
import com.intellij.openapi.application.ApplicationManager;
import com.intellij.openapi.fileEditor.FileDocumentManager;
import com.intellij.openapi.fileEditor.FileEditorManager;
import com.intellij.openapi.progress.ProgressIndicator;
import com.intellij.openapi.progress.Task;
import com.intellij.openapi.project.Project;
import com.intellij.openapi.vfs.LocalFileSystem;
import com.intellij.openapi.vfs.VirtualFile;
import org.jetbrains.annotations.NotNull;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Botão direito numa pasta (ou arquivo .java) → gera diagrama-uml.mmd, .png e .drawio na pasta.
 * Chama o motor Node (java-uml.js), o mesmo usado pela extensão do Mermaid.
 */
public class GerarUmlAction extends AnAction {

    private static final String GROUP = "Java UML";

    /** Opções extras passadas ao motor; as subclasses mudam isto. */
    protected List<String> extraArgs() {
        return List.of();
    }

    @Override
    public @NotNull ActionUpdateThread getActionUpdateThread() {
        return ActionUpdateThread.BGT;
    }

    @Override
    public void update(@NotNull AnActionEvent e) {
        VirtualFile f = e.getData(CommonDataKeys.VIRTUAL_FILE);
        boolean ok = e.getProject() != null && f != null && f.isInLocalFileSystem()
                && (f.isDirectory() || "java".equals(f.getExtension()));
        e.getPresentation().setEnabledAndVisible(ok);
    }

    @Override
    public void actionPerformed(@NotNull AnActionEvent e) {
        Project project = e.getProject();
        VirtualFile f = e.getData(CommonDataKeys.VIRTUAL_FILE);
        if (project == null || f == null) return;
        VirtualFile dir = f.isDirectory() ? f : f.getParent();

        File cli;
        try {
            cli = cliFile();
        } catch (Exception ex) {
            avisar(project, "Motor não encontrado", esc(ex.getMessage()), NotificationType.ERROR, null, null, null);
            return;
        }

        // salva arquivos abertos antes de ler do disco
        FileDocumentManager.getInstance().saveAllDocuments();

        new Task.Backgroundable(project, "Gerando diagrama UML de " + dir.getName(), false) {
            @Override
            public void run(@NotNull ProgressIndicator indicator) {
                indicator.setIndeterminate(true);
                List<String> params = new ArrayList<>();
                params.add(cli.getPath());
                params.add(dir.getPath());
                params.addAll(extraArgs());
                if (SemCorToggle.ativo()) params.add("--sem-cor");
                GeneralCommandLine cmd = new GeneralCommandLine(nodeExecutable())
                        .withParameters(params)
                        .withCharset(StandardCharsets.UTF_8)
                        .withWorkDirectory(cli.getParentFile());
                ProcessOutput out;
                try {
                    out = new CapturingProcessHandler(cmd).runProcess(180_000);
                } catch (Exception ex) {
                    avisar(project, "Erro ao gerar UML", esc(ex.getMessage()) + "<br>O Node.js está instalado?", NotificationType.ERROR, null, null, null);
                    return;
                }

                String base = dir.getPath() + "/diagrama-uml";
                VirtualFile png = LocalFileSystem.getInstance().refreshAndFindFileByPath(base + ".png");
                VirtualFile mmd = LocalFileSystem.getInstance().refreshAndFindFileByPath(base + ".mmd");
                if (png != null) png.refresh(false, false);
                if (mmd != null) mmd.refresh(false, false);
                VirtualFile drawio = LocalFileSystem.getInstance().refreshAndFindFileByPath(base + ".drawio");
                if (drawio != null) drawio.refresh(false, false);
                dir.refresh(false, false);

                if (out.getExitCode() != 0 || out.isTimeout()) {
                    String msg = out.isTimeout() ? "Demorou demais (mais de 3 min)." : esc(out.getStderr().isBlank() ? out.getStdout() : out.getStderr());
                    avisar(project, "Erro ao gerar UML", msg, NotificationType.ERROR, null, mmd, null);
                    return;
                }

                StringBuilder body = new StringBuilder();
                String resumo = "";
                List<String> conferir = new ArrayList<>();
                List<String> avisos = new ArrayList<>();
                String ignoradas = "";
                for (String line : out.getStdout().split("\\R")) {
                    if (line.startsWith("RESUMO: ")) resumo = line.substring(8);
                    else if (line.contains("[CONFERIR]")) conferir.add(line.replace("[CONFERIR]", "").trim());
                    else if (line.startsWith("AVISO: ") || line.startsWith("ERRO ao ler")) avisos.add(line);
                    else if (line.startsWith("Ignorada(s) por ser teste: ")) ignoradas = line.substring(27).replaceAll("\\s*\\(use.*$", "");
                }
                body.append(esc(resumo));
                if (!ignoradas.isEmpty()) body.append("<br>Classes de teste fora do diagrama: ").append(esc(ignoradas));
                for (String a : avisos) body.append("<br>⚠ ").append(esc(a));
                for (String c : conferir) body.append("<br>⚠ Conferir: ").append(esc(c));

                NotificationType type = conferir.isEmpty() && avisos.isEmpty() ? NotificationType.INFORMATION : NotificationType.WARNING;
                avisar(project, "UML gerado em " + dir.getName(), body.toString(), type, png, mmd, drawio);

                if (png != null) {
                    ApplicationManager.getApplication().invokeLater(() -> {
                        if (!project.isDisposed()) FileEditorManager.getInstance(project).openFile(png, true);
                    });
                }
            }
        }.queue();
    }

    // Com o plugin "Diagrams.net Integration" abre editável dentro do IntelliJ; sem ele, no app padrão do sistema (draw.io).
    private static void abrirDrawio(Project project, VirtualFile drawio) {
        boolean pluginDrawio = false;
        for (String id : new String[] {"de.docs_as_co.intellij.plugin.diagramsnet", "de.docs_as_co.intellij.plugin.drawio"}) {
            if (com.intellij.ide.plugins.PluginManagerCore.isPluginInstalled(com.intellij.openapi.extensions.PluginId.getId(id))) pluginDrawio = true;
        }
        if (pluginDrawio) FileEditorManager.getInstance(project).openFile(drawio, true);
        else com.intellij.ide.actions.RevealFileAction.openFile(new java.io.File(drawio.getPath()));
    }

    private static void avisar(Project project, String title, String content, NotificationType type, VirtualFile png, VirtualFile mmd, VirtualFile drawio) {
        Notification n = NotificationGroupManager.getInstance().getNotificationGroup(GROUP)
                .createNotification(title, content, type);
        if (png != null) n.addAction(NotificationAction.createSimple("Abrir PNG", () -> FileEditorManager.getInstance(project).openFile(png, true)));
        if (mmd != null) n.addAction(NotificationAction.createSimple("Abrir .mmd", () -> FileEditorManager.getInstance(project).openFile(mmd, true)));
        if (drawio != null) n.addAction(NotificationAction.createSimple("Abrir .drawio", () -> abrirDrawio(project, drawio)));
        n.notify(project);
    }

    /**
     * Motor: JAVA_UML_CLI (se definido) ou o motor embutido no plugin (engine.zip),
     * extraído uma vez para a pasta de sistema do IntelliJ.
     */
    static synchronized File cliFile() throws java.io.IOException {
        String env = System.getenv("JAVA_UML_CLI");
        if (env != null && !env.isBlank()) return new File(env);

        String version;
        try (java.io.InputStream v = GerarUmlAction.class.getResourceAsStream("/engine/engine.version")) {
            if (v == null) throw new java.io.IOException("engine.version não está no plugin");
            version = new String(v.readAllBytes(), StandardCharsets.UTF_8).trim();
        }
        File root = new File(com.intellij.openapi.application.PathManager.getSystemPath(), "java-uml-engine/" + version);
        File cli = new File(root, "cli/java-uml.js");
        if (cli.isFile()) return cli;

        try (java.io.InputStream in = GerarUmlAction.class.getResourceAsStream("/engine/engine.zip")) {
            if (in == null) throw new java.io.IOException("engine.zip não está no plugin");
            java.util.zip.ZipInputStream zip = new java.util.zip.ZipInputStream(in);
            java.util.zip.ZipEntry e;
            String rootPath = root.getCanonicalPath() + File.separator;
            while ((e = zip.getNextEntry()) != null) {
                File out = new File(root, e.getName());
                if (!out.getCanonicalPath().startsWith(rootPath)) continue;
                if (e.isDirectory()) { out.mkdirs(); continue; }
                out.getParentFile().mkdirs();
                java.nio.file.Files.copy(zip, out.toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
            }
        }
        if (!cli.isFile()) throw new java.io.IOException("Falha ao extrair o motor em " + root);
        return cli;
    }

    static String nodeExecutable() {
        String[] candidates = {
                System.getenv("JAVA_UML_NODE"),
                "C:\\Program Files\\nodejs\\node.exe",
                "C:\\Program Files (x86)\\nodejs\\node.exe",
                "/usr/local/bin/node",
                "/opt/homebrew/bin/node",
                "/usr/bin/node",
        };
        for (String c : candidates) if (c != null && new File(c).isFile()) return c;
        return "node";
    }

    private static String esc(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\n", "<br>");
    }

    /** Variante: inclui construtores. */
    public static class ComConstrutores extends GerarUmlAction {
        @Override
        protected List<String> extraArgs() {
            return List.of("--construtores");
        }
    }

    /** Variante: sem getters/setters. */
    public static class SemGetters extends GerarUmlAction {
        @Override
        protected List<String> extraArgs() {
            return List.of("--sem-getters");
        }
    }
}

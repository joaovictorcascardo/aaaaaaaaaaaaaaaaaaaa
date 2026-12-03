package br.javauml;

import com.intellij.ide.util.PropertiesComponent;
import com.intellij.openapi.actionSystem.ActionUpdateThread;
import com.intellij.openapi.actionSystem.AnActionEvent;
import com.intellij.openapi.actionSystem.ToggleAction;
import org.jetbrains.annotations.NotNull;

/** Liga/desliga o modo sem cor (branco + linhas pretas). Fica salvo entre sessões. */
public class SemCorToggle extends ToggleAction {
    private static final String KEY = "javauml.semCor";

    static boolean ativo() {
        return PropertiesComponent.getInstance().getBoolean(KEY, false);
    }

    @Override
    public @NotNull ActionUpdateThread getActionUpdateThread() {
        return ActionUpdateThread.BGT;
    }

    @Override
    public boolean isSelected(@NotNull AnActionEvent e) {
        return ativo();
    }

    @Override
    public void setSelected(@NotNull AnActionEvent e, boolean state) {
        PropertiesComponent.getInstance().setValue(KEY, state, false);
    }
}

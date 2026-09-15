'use client'

const sections = [
  { id: 'avaliar-voluntarios', title: 'Avaliar inscrições de voluntário' },
  { id: 'voluntarios', title: 'Voluntários' },
  { id: 'projetos', title: 'Projetos e eventos' },
  { id: 'areas-atuacao', title: 'Áreas de atuação' },
  { id: 'conteudo', title: 'Conteúdo do site' },
  { id: 'notas-fiscais', title: 'Notas fiscais' },
  { id: 'usuarios', title: 'Usuários e perfis' },
  { id: 'limites', title: 'Limites automáticos' },
  { id: 'erros-comuns', title: 'Erros comuns' },
]

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-20 text-xl font-semibold">
      {children}
    </h2>
  )
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>
}

function Li({ children }: { children: React.ReactNode }) {
  return <li className="text-sm leading-relaxed text-muted-foreground">{children}</li>
}

export function HelpContent() {
  return (
    <div className="px-4 lg:px-6 space-y-8 pb-12">
      <div>
        <h1 className="text-2xl font-semibold">Ajuda — Manual do Painel</h1>
        <p className="text-muted-foreground mt-1">
          Guia de operação do painel administrativo da Ascesa: fluxos, regras e limites de cada área.
        </p>
      </div>

      <nav aria-label="Índice" className="rounded-xl border p-4">
        <p className="text-sm font-medium mb-2">Nesta página</p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section className="space-y-3">
        <H2 id="avaliar-voluntarios">Avaliar inscrições de voluntário</H2>
        <P>
          Quando um visitante se inscreve como voluntário em um projeto, a inscrição chega com status{' '}
          <strong>Pendente</strong>. Cabe à equipe aprovar ou rejeitar cada inscrição:
        </P>
        <ol className="list-decimal pl-5 space-y-1">
          <Li>
            Acesse <strong>Projetos</strong> no menu lateral e clique em <strong>Ver voluntários</strong> no
            cartão do projeto.
          </Li>
          <Li>Altere o status de cada inscrição (Aprovado ou Rejeitado) na coluna Status.</Li>
          <Li>
            Clique em <strong>Salvar e notificar</strong>. Todas as alterações são salvas de uma vez: ou todas
            valem, ou nenhuma vale (se algo falhar, nada muda e você pode tentar de novo).
          </Li>
        </ol>
        <P>
          A cada salvamento, o sistema envia um e-mail automático ao voluntário informando o resultado. Se o
          serviço de e-mail estiver fora do ar, o status fica salvo mesmo assim e o painel avisa quais
          voluntários não foram notificados.
        </P>
      </section>

      <section className="space-y-3">
        <H2 id="voluntarios">Voluntários</H2>
        <P>
          A página <strong>Voluntários</strong> lista todas as pessoas cadastradas, com busca por nome ou e-mail.
          É possível adicionar voluntários manualmente (<strong>Novo voluntário</strong>), editar e excluir.
        </P>
        <ul className="list-disc pl-5 space-y-1">
          <Li>O e-mail identifica o voluntário: se a mesma pessoa se inscrever em outro projeto, o cadastro é reaproveitado.</Li>
          <Li>Cada pessoa só pode se inscrever uma vez no mesmo projeto — inscrições repetidas são recusadas.</Li>
          <Li>O telefone usa máscara automática e é salvo só com números.</Li>
          <Li>
            Atenção ao excluir: apagar um voluntário apaga também todas as inscrições dele. Apagar um projeto
            apaga as inscrições daquele projeto. Essas ações não têm como desfazer.
          </Li>
        </ul>
      </section>

      <section className="space-y-3">
        <H2 id="projetos">Projetos e eventos</H2>
        <P>
          Projetos são os eventos da ONG (mutirões, feiras de adoção, campanhas). Todo projeto precisa estar
          vinculado a uma área de atuação.
        </P>
        <ul className="list-disc pl-5 space-y-1">
          <Li>Quando as vagas esgotam, novas inscrições são recusadas automaticamente.</Li>
          <Li>Projetos com data de evento mostram o contador de inscritos e o botão Ver voluntários.</Li>
          <Li>O campo de destaque exibe o projeto na página inicial do site.</Li>
          <Li>O endereço de cada projeto/projeto na web é gerado a partir do título (só letras minúsculas e traços).</Li>
        </ul>
      </section>

      <section className="space-y-3">
        <H2 id="areas-atuacao">Áreas de atuação</H2>
        <P>
          As áreas são as frentes de trabalho da ONG (resgate, castração, adoção, entre outras) e aparecem na
          página <strong>Como Atuamos</strong> do site. Cada área tem título, descrição, imagem de capa e um ícone.
        </P>
        <ul className="list-disc pl-5 space-y-1">
          <Li>Todo projeto precisa pertencer a uma área — não é possível criar projeto sem ela.</Li>
          <Li>Uma área com projetos vinculados não pode ser excluída: transfira ou apague os projetos dela primeiro.</Li>
          <Li>Membros da equipe podem ser vinculados a uma ou mais áreas.</Li>
        </ul>
      </section>

      <section className="space-y-3">
        <H2 id="conteudo">Conteúdo do site</H2>
        <P>
          As demais áreas são gerenciadas direto nas páginas públicas do site (com login feito, use os botões{' '}
          <strong>Adicionar</strong>, editar e excluir visíveis nas seções):
        </P>
        <ul className="list-disc pl-5 space-y-1">
          <Li><strong>Animais:</strong> espécie, raça, porte, status (disponível, adotado, lar temporário) e fotos. Animais em destaque aparecem na página inicial.</Li>
          <Li><strong>Blog:</strong> posts podem ser salvos como rascunho ou publicados; só os publicados aparecem no site.</Li>
          <Li><strong>Depoimentos:</strong> cabem no máximo 20 — para adicionar um novo, apague um antigo.</Li>
          <Li><strong>Equipe, parceiros, estatísticas:</strong> cadastro simples, com ordenação onde aplicável.</Li>
          <Li><strong>Galeria e documentos:</strong> imagens passam pela biblioteca de mídia; documentos de transparência ficam organizados por categoria.</Li>
          <Li><strong>Doações:</strong> métodos PIX, transferência e dinheiro, configurados pela equipe. Métodos desativados somem do site. O site só exibe os dados — não processa pagamentos.</Li>
        </ul>
      </section>

      <section className="space-y-3">
        <H2 id="notas-fiscais">Notas fiscais</H2>
        <P>
          Visitantes enviam notas fiscais pela página de <strong>Doações</strong> (botão Enviar Nota Fiscal), sem
          precisar de conta. São dois tipos: <strong>chave de acesso</strong> (código de 44 números) e{' '}
          <strong>nota detalhada</strong> (CNPJ, COO e valor). O processamento é manual:
        </P>
        <ol className="list-decimal pl-5 space-y-1">
          <Li>Abra <strong>Notas Fiscais</strong> no menu e consulte os dados recebidos.</Li>
          <Li>Registre a nota manualmente no site do governo.</Li>
          <Li>Exclua a nota do painel após o registro.</Li>
        </ol>
        <P>As notas não ficam armazenadas permanentemente nem geram relatório interno.</P>
      </section>

      <section className="space-y-3">
        <H2 id="usuarios">Usuários e perfis</H2>
        <ul className="list-disc pl-5 space-y-1">
          <Li><strong>ADMIN</strong> tem acesso total, incluindo a gestão de usuários. <strong>STAFF</strong> opera projetos, voluntários, conteúdo e configurações (não vê Usuários nem Notas Fiscais).</Li>
          <Li>Visitantes não têm conta: o login é exclusivo da equipe interna.</Li>
          <Li>Existe um único administrador por vez: para promover outra pessoa, remova o atual primeiro.</Li>
          <Li>Senhas precisam ter no mínimo 6 caracteres.</Li>
          <Li>Em <strong>Perfil</strong> (menu do usuário) cada pessoa edita nome, e-mail e a própria senha.</Li>
        </ul>
      </section>

      <section className="space-y-3">
        <H2 id="limites">Limites automáticos</H2>
        <P>Algumas proteções funcionam sozinhas, sem ação da equipe:</P>
        <ul className="list-disc pl-5 space-y-1">
          <Li>Formulários públicos têm limite de envios por minuto contra robôs (spam).</Li>
          <Li>Inscrições respeitam o número de vagas do projeto.</Li>
          <Li>O login bloqueia temporariamente após tentativas seguidas erradas.</Li>
        </ul>
      </section>

      <section className="space-y-3">
        <H2 id="erros-comuns">Erros comuns</H2>
        <ul className="list-disc pl-5 space-y-1">
          <Li>
            <strong>Voluntário não recebeu o e-mail:</strong> ao salvar, o painel avisa quem ficou sem
            notificação. Confira se o e-mail do cadastro está correto; se estiver, tente salvar novamente.
          </Li>
          <Li>
            <strong>Inscrição recusada por vagas esgotadas:</strong> o projeto atingiu o limite de vagas. Aumente
            as vagas na edição do projeto ou oriente o voluntário a escolher outro projeto.
          </Li>
          <Li>
            <strong>Endereço da página inválido:</strong> títulos de área, projeto e post geram o endereço
            automaticamente (só minúsculas e traços). Se editar o campo à mão, mantenha esse padrão.
          </Li>
          <Li>
            <strong>Chave de acesso rejeitada:</strong> ela precisa ter exatamente 44 números, sem letras, pontos ou traços.
          </Li>
          <Li>
            <strong>Não consigo entrar (login bloqueado):</strong> aguarde alguns minutos após várias tentativas
            erradas e confira usuário e senha. Se esqueceu a senha, peça a um administrador para redefini-la.
          </Li>
        </ul>
      </section>
    </div>
  )
}

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      agendamento_series: {
        Row: {
          a_cada_semanas: number
          barbearia_id: string
          criado_em: string
          criado_por: string | null
          id: string
          resultado: Json | null
          unidade_id: string
          vezes: number
        }
        ComputedFields: never
        Insert: {
          a_cada_semanas: number
          barbearia_id: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          resultado?: Json | null
          unidade_id: string
          vezes: number
        }
        Update: {
          a_cada_semanas?: number
          barbearia_id?: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          resultado?: Json | null
          unidade_id?: string
          vezes?: number
        }
        Relationships: [
          {
            foreignKeyName: "agendamento_series_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamento_series_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      agendamento_servicos: {
        Row: {
          agendamento_id: string
          barbearia_id: string
          criado_em: string
          duracao_min: number
          id: string
          preco: number
          servico_id: string
          unidade_id: string
        }
        ComputedFields: never
        Insert: {
          agendamento_id: string
          barbearia_id: string
          criado_em?: string
          duracao_min: number
          id?: string
          preco: number
          servico_id: string
          unidade_id: string
        }
        Update: {
          agendamento_id?: string
          barbearia_id?: string
          criado_em?: string
          duracao_min?: number
          id?: string
          preco?: number
          servico_id?: string
          unidade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agendamento_servicos_barbearia_id_agendamento_id_fkey"
            columns: ["barbearia_id", "agendamento_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "agendamento_servicos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamento_servicos_barbearia_id_servico_id_fkey"
            columns: ["barbearia_id", "servico_id"]
            referencedRelation: "servicos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "agendamento_servicos_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      agendamentos: {
        Row: {
          barbearia_id: string
          barbeiro_escolhido: boolean
          barbeiro_id: string
          cancelado_em: string | null
          cancelado_por: string | null
          chegou_em: string | null
          cliente_id: string | null
          comanda_id: string | null
          criado_em: string
          fim: string
          google_event_id: string | null
          id: string
          inicio: string
          marcado_em: string | null
          motivo_cancelamento: string | null
          origem: string
          premio_id: string | null
          promo_prevista: Json | null
          serie_id: string | null
          sinal_expira_em: string | null
          sinal_pago: number
          status: string
          unidade_id: string
          valor_previsto: number
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          barbeiro_escolhido?: boolean
          barbeiro_id: string
          cancelado_em?: string | null
          cancelado_por?: string | null
          chegou_em?: string | null
          cliente_id?: string | null
          comanda_id?: string | null
          criado_em?: string
          fim: string
          google_event_id?: string | null
          id?: string
          inicio: string
          marcado_em?: string | null
          motivo_cancelamento?: string | null
          origem?: string
          premio_id?: string | null
          promo_prevista?: Json | null
          serie_id?: string | null
          sinal_expira_em?: string | null
          sinal_pago?: number
          status?: string
          unidade_id: string
          valor_previsto?: number
        }
        Update: {
          barbearia_id?: string
          barbeiro_escolhido?: boolean
          barbeiro_id?: string
          cancelado_em?: string | null
          cancelado_por?: string | null
          chegou_em?: string | null
          cliente_id?: string | null
          comanda_id?: string | null
          criado_em?: string
          fim?: string
          google_event_id?: string | null
          id?: string
          inicio?: string
          marcado_em?: string | null
          motivo_cancelamento?: string | null
          origem?: string
          premio_id?: string | null
          promo_prevista?: Json | null
          serie_id?: string | null
          sinal_expira_em?: string | null
          sinal_pago?: number
          status?: string
          unidade_id?: string
          valor_previsto?: number
        }
        Relationships: [
          {
            foreignKeyName: "agendamentos_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "agendamentos_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "agendamentos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "agendamentos_comanda_fk"
            columns: ["barbearia_id", "comanda_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "agendamentos_serie_fk"
            columns: ["barbearia_id", "serie_id"]
            referencedRelation: "agendamento_series"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      assinatura_usos: {
        Row: {
          agendamento_id: string | null
          assinatura_id: string
          barbearia_id: string
          barbeiro_id: string | null
          comanda_id: string
          comanda_item_id: string
          criado_em: string
          data_uso: string
          estornado_em: string | null
          id: string
          qtd: number
        }
        ComputedFields: never
        Insert: {
          agendamento_id?: string | null
          assinatura_id: string
          barbearia_id: string
          barbeiro_id?: string | null
          comanda_id: string
          comanda_item_id: string
          criado_em?: string
          data_uso: string
          estornado_em?: string | null
          id?: string
          qtd: number
        }
        Update: {
          agendamento_id?: string | null
          assinatura_id?: string
          barbearia_id?: string
          barbeiro_id?: string | null
          comanda_id?: string
          comanda_item_id?: string
          criado_em?: string
          data_uso?: string
          estornado_em?: string | null
          id?: string
          qtd?: number
        }
        Relationships: [
          {
            foreignKeyName: "assinatura_usos_barbearia_id_agendamento_id_fkey"
            columns: ["barbearia_id", "agendamento_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "assinatura_usos_barbearia_id_assinatura_id_fkey"
            columns: ["barbearia_id", "assinatura_id"]
            referencedRelation: "assinaturas_clube"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "assinatura_usos_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "assinatura_usos_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "assinatura_usos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      assinaturas_clube: {
        Row: {
          barbearia_id: string
          cliente_id: string
          criado_em: string
          falhas: number
          id: string
          plano_id: string
          proxima_cobranca: string | null
          status: string
          usos_no_ciclo: number
          valido_ate: string | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          cliente_id: string
          criado_em?: string
          falhas?: number
          id?: string
          plano_id: string
          proxima_cobranca?: string | null
          status?: string
          usos_no_ciclo?: number
          valido_ate?: string | null
        }
        Update: {
          barbearia_id?: string
          cliente_id?: string
          criado_em?: string
          falhas?: number
          id?: string
          plano_id?: string
          proxima_cobranca?: string | null
          status?: string
          usos_no_ciclo?: number
          valido_ate?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assinaturas_clube_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "assinaturas_clube_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assinaturas_clube_barbearia_id_plano_id_fkey"
            columns: ["barbearia_id", "plano_id"]
            referencedRelation: "planos_clube"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      auditoria: {
        Row: {
          acao: string
          antes: Json | null
          barbearia_id: string
          criado_em: string
          depois: Json | null
          id: string
          registro_id: string | null
          tabela: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          antes?: Json | null
          barbearia_id: string
          criado_em?: string
          depois?: Json | null
          id?: string
          registro_id?: string | null
          tabela: string
          user_id?: string | null
        }
        Update: {
          acao?: string
          antes?: Json | null
          barbearia_id?: string
          criado_em?: string
          depois?: Json | null
          id?: string
          registro_id?: string | null
          tabela?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_dono: {
        Row: {
          barbearia_id: string
          criado_em: string
          id: string
          link_google: string | null
          resumo_diario: boolean
          resumo_mentor: boolean
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          criado_em?: string
          id?: string
          link_google?: string | null
          resumo_diario?: boolean
          resumo_mentor?: boolean
          telefone?: string | null
        }
        Update: {
          barbearia_id?: string
          criado_em?: string
          id?: string
          link_google?: string | null
          resumo_diario?: boolean
          resumo_mentor?: boolean
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "avisos_dono_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      barbearias: {
        Row: {
          bairro: string | null
          cidade: string | null
          cor: string | null
          criado_em: string
          exemplo: boolean
          exemplo_dono: string | null
          fuso: string
          id: string
          logo: string | null
          nome: string
          plano_id: string | null
          slug: string
          status: string
          teste_ate: string | null
          uf: string | null
          vence_em: string | null
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          cidade?: string | null
          cor?: string | null
          criado_em?: string
          exemplo?: boolean
          exemplo_dono?: string | null
          fuso?: string
          id?: string
          logo?: string | null
          nome: string
          plano_id?: string | null
          slug: string
          status?: string
          teste_ate?: string | null
          uf?: string | null
          vence_em?: string | null
        }
        Update: {
          bairro?: string | null
          cidade?: string | null
          cor?: string | null
          criado_em?: string
          exemplo?: boolean
          exemplo_dono?: string | null
          fuso?: string
          id?: string
          logo?: string | null
          nome?: string
          plano_id?: string | null
          slug?: string
          status?: string
          teste_ate?: string | null
          uf?: string | null
          vence_em?: string | null
        }
        Relationships: []
      }
      barbeiros: {
        Row: {
          aluguel_periodo: string
          aluguel_valor: number
          aparencia: Json | null
          ativo: boolean
          barbearia_id: string
          comissao_produto_pct: number
          comissao_servico_pct: number
          cor: string | null
          criado_em: string
          foto: string | null
          id: string
          modelo: string
          nome: string
          ordem_rodizio: number
          salario_valor: number
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          aluguel_periodo?: string
          aluguel_valor?: number
          aparencia?: Json | null
          ativo?: boolean
          barbearia_id: string
          comissao_produto_pct?: number
          comissao_servico_pct?: number
          cor?: string | null
          criado_em?: string
          foto?: string | null
          id?: string
          modelo?: string
          nome: string
          ordem_rodizio?: number
          salario_valor?: number
          telefone?: string | null
        }
        Update: {
          aluguel_periodo?: string
          aluguel_valor?: number
          aparencia?: Json | null
          ativo?: boolean
          barbearia_id?: string
          comissao_produto_pct?: number
          comissao_servico_pct?: number
          cor?: string | null
          criado_em?: string
          foto?: string | null
          id?: string
          modelo?: string
          nome?: string
          ordem_rodizio?: number
          salario_valor?: number
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "barbeiros_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      bloqueios: {
        Row: {
          barbearia_id: string
          barbeiro_id: string
          criado_em: string
          fim: string
          id: string
          inicio: string
          motivo: string | null
          unidade_id: string | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          barbeiro_id: string
          criado_em?: string
          fim: string
          id?: string
          inicio: string
          motivo?: string | null
          unidade_id?: string | null
        }
        Update: {
          barbearia_id?: string
          barbeiro_id?: string
          criado_em?: string
          fim?: string
          id?: string
          inicio?: string
          motivo?: string | null
          unidade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bloqueios_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "bloqueios_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bloqueios_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      caixa_movimentos: {
        Row: {
          barbearia_id: string
          caixa_id: string
          criado_em: string
          id: string
          motivo: string | null
          tipo: string
          unidade_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          caixa_id: string
          criado_em?: string
          id?: string
          motivo?: string | null
          tipo: string
          unidade_id: string
          valor: number
        }
        Update: {
          barbearia_id?: string
          caixa_id?: string
          criado_em?: string
          id?: string
          motivo?: string | null
          tipo?: string
          unidade_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "caixa_movimentos_barbearia_id_caixa_id_fkey"
            columns: ["barbearia_id", "caixa_id"]
            referencedRelation: "caixas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "caixa_movimentos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_movimentos_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      caixas: {
        Row: {
          aberto_por: string
          barbearia_id: string
          criado_em: string
          diferenca: number | null
          fechado_em: string | null
          fechado_por: string | null
          id: string
          resumo: Json | null
          unidade_id: string
          valor_contado: number | null
          valor_inicial: number
        }
        ComputedFields: never
        Insert: {
          aberto_por: string
          barbearia_id: string
          criado_em?: string
          diferenca?: number | null
          fechado_em?: string | null
          fechado_por?: string | null
          id?: string
          resumo?: Json | null
          unidade_id: string
          valor_contado?: number | null
          valor_inicial?: number
        }
        Update: {
          aberto_por?: string
          barbearia_id?: string
          criado_em?: string
          diferenca?: number | null
          fechado_em?: string | null
          fechado_por?: string | null
          id?: string
          resumo?: Json | null
          unidade_id?: string
          valor_contado?: number | null
          valor_inicial?: number
        }
        Relationships: [
          {
            foreignKeyName: "caixas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixas_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      calendario_conexoes: {
        Row: {
          barbearia_id: string
          barbeiro_id: string
          calendario_id: string | null
          conta: string
          criado_em: string
          expira_em: string | null
          id: string
          token_acesso_cifrado: string | null
          token_atualizacao_cifrado: string | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          barbeiro_id: string
          calendario_id?: string | null
          conta: string
          criado_em?: string
          expira_em?: string | null
          id?: string
          token_acesso_cifrado?: string | null
          token_atualizacao_cifrado?: string | null
        }
        Update: {
          barbearia_id?: string
          barbeiro_id?: string
          calendario_id?: string | null
          conta?: string
          criado_em?: string
          expira_em?: string | null
          id?: string
          token_acesso_cifrado?: string | null
          token_atualizacao_cifrado?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calendario_conexoes_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "calendario_conexoes_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      cashback_movimentos: {
        Row: {
          barbearia_id: string
          cancelado: boolean
          cliente_id: string
          comanda_id: string | null
          criado_em: string
          expira_em: string | null
          id: string
          lotes: Json | null
          pagamento_id: string | null
          promocao_id: string | null
          restante: number
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          cancelado?: boolean
          cliente_id: string
          comanda_id?: string | null
          criado_em?: string
          expira_em?: string | null
          id?: string
          lotes?: Json | null
          pagamento_id?: string | null
          promocao_id?: string | null
          restante?: number
          tipo: string
          valor: number
        }
        Update: {
          barbearia_id?: string
          cancelado?: boolean
          cliente_id?: string
          comanda_id?: string | null
          criado_em?: string
          expira_em?: string | null
          id?: string
          lotes?: Json | null
          pagamento_id?: string | null
          promocao_id?: string | null
          restante?: number
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "cashback_movimentos_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "cashback_movimentos_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "cashback_movimentos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cashback_movimentos_barbearia_id_promocao_id_fkey"
            columns: ["barbearia_id", "promocao_id"]
            referencedRelation: "promocoes"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      clientes: {
        Row: {
          aceita_mensagens: boolean
          barbearia_id: string
          barbeiro_preferido_id: string | null
          ciclo_confianca: number | null
          ciclo_dias: number | null
          ciclo_nivel: string | null
          codigo_indicacao: string | null
          contato_pessoal: boolean
          criado_em: string
          faltas: number
          id: string
          indicado_por_id: string | null
          lista_negra: boolean
          lista_negra_desde: string | null
          lista_negra_saiu_em: string | null
          marcadores: string[]
          nascimento: string | null
          nome: string
          proxima_data_prevista: string | null
          saldo_cashback: number
          telefone: string | null
          total_atendimentos: number
          total_gasto: number
          ultimo_atendimento_em: string | null
        }
        ComputedFields: never
        Insert: {
          aceita_mensagens?: boolean
          barbearia_id: string
          barbeiro_preferido_id?: string | null
          ciclo_confianca?: number | null
          ciclo_dias?: number | null
          ciclo_nivel?: string | null
          codigo_indicacao?: string | null
          contato_pessoal?: boolean
          criado_em?: string
          faltas?: number
          id?: string
          indicado_por_id?: string | null
          lista_negra?: boolean
          lista_negra_desde?: string | null
          lista_negra_saiu_em?: string | null
          marcadores?: string[]
          nascimento?: string | null
          nome: string
          proxima_data_prevista?: string | null
          saldo_cashback?: number
          telefone?: string | null
          total_atendimentos?: number
          total_gasto?: number
          ultimo_atendimento_em?: string | null
        }
        Update: {
          aceita_mensagens?: boolean
          barbearia_id?: string
          barbeiro_preferido_id?: string | null
          ciclo_confianca?: number | null
          ciclo_dias?: number | null
          ciclo_nivel?: string | null
          codigo_indicacao?: string | null
          contato_pessoal?: boolean
          criado_em?: string
          faltas?: number
          id?: string
          indicado_por_id?: string | null
          lista_negra?: boolean
          lista_negra_desde?: string | null
          lista_negra_saiu_em?: string | null
          marcadores?: string[]
          nascimento?: string | null
          nome?: string
          proxima_data_prevista?: string | null
          saldo_cashback?: number
          telefone?: string | null
          total_atendimentos?: number
          total_gasto?: number
          ultimo_atendimento_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clientes_barbearia_id_barbeiro_preferido_id_fkey"
            columns: ["barbearia_id", "barbeiro_preferido_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "clientes_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clientes_barbearia_id_indicado_por_id_fkey"
            columns: ["barbearia_id", "indicado_por_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      cobrancas: {
        Row: {
          agendamento_id: string | null
          assinatura_id: string | null
          barbearia_id: string
          barbeiro_id: string | null
          caixa_id: string | null
          cliente_id: string | null
          comanda_id: string | null
          criado_em: string
          destinado_em: string | null
          destino: string | null
          expira_em: string | null
          falhou_em: string | null
          forma_balcao: string | null
          id: string
          link: string | null
          pacote_id: string | null
          pago_em: string | null
          pix_copia_cola: string | null
          provedor: string
          provedor_id: string | null
          recebido_por: string | null
          status: string
          tipo: string
          vale_id: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          agendamento_id?: string | null
          assinatura_id?: string | null
          barbearia_id: string
          barbeiro_id?: string | null
          caixa_id?: string | null
          cliente_id?: string | null
          comanda_id?: string | null
          criado_em?: string
          destinado_em?: string | null
          destino?: string | null
          expira_em?: string | null
          falhou_em?: string | null
          forma_balcao?: string | null
          id?: string
          link?: string | null
          pacote_id?: string | null
          pago_em?: string | null
          pix_copia_cola?: string | null
          provedor?: string
          provedor_id?: string | null
          recebido_por?: string | null
          status?: string
          tipo: string
          vale_id?: string | null
          valor: number
        }
        Update: {
          agendamento_id?: string | null
          assinatura_id?: string | null
          barbearia_id?: string
          barbeiro_id?: string | null
          caixa_id?: string | null
          cliente_id?: string | null
          comanda_id?: string | null
          criado_em?: string
          destinado_em?: string | null
          destino?: string | null
          expira_em?: string | null
          falhou_em?: string | null
          forma_balcao?: string | null
          id?: string
          link?: string | null
          pacote_id?: string | null
          pago_em?: string | null
          pix_copia_cola?: string | null
          provedor?: string
          provedor_id?: string | null
          recebido_por?: string | null
          status?: string
          tipo?: string
          vale_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "cobrancas_barbearia_id_agendamento_id_fkey"
            columns: ["barbearia_id", "agendamento_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "cobrancas_barbearia_id_assinatura_id_fkey"
            columns: ["barbearia_id", "assinatura_id"]
            referencedRelation: "assinaturas_clube"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "cobrancas_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "cobrancas_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "cobrancas_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "cobrancas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cobrancas_barbearia_id_pacote_id_fkey"
            columns: ["barbearia_id", "pacote_id"]
            referencedRelation: "pacotes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "cobrancas_barbearia_id_vale_id_fkey"
            columns: ["barbearia_id", "vale_id"]
            referencedRelation: "vales_presente"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "cobrancas_caixa_fk"
            columns: ["barbearia_id", "caixa_id"]
            referencedRelation: "caixas"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      coletas_preco: {
        Row: {
          atualizada_em: string
          bairro: string | null
          barbearia_id: string
          buscas: number
          cidade: string
          cidade_chave: string
          concluida_em: string | null
          criado_em: string
          encontradas: number
          etapa: string
          id: string
          iniciada_em: string
          mensagem: string | null
          paginas: number
          status: string
          uf: string
          vizinhas: string[]
        }
        ComputedFields: never
        Insert: {
          atualizada_em?: string
          bairro?: string | null
          barbearia_id: string
          buscas?: number
          cidade: string
          cidade_chave: string
          concluida_em?: string | null
          criado_em?: string
          encontradas?: number
          etapa?: string
          id?: string
          iniciada_em?: string
          mensagem?: string | null
          paginas?: number
          status?: string
          uf: string
          vizinhas?: string[]
        }
        Update: {
          atualizada_em?: string
          bairro?: string | null
          barbearia_id?: string
          buscas?: number
          cidade?: string
          cidade_chave?: string
          concluida_em?: string | null
          criado_em?: string
          encontradas?: number
          etapa?: string
          id?: string
          iniciada_em?: string
          mensagem?: string | null
          paginas?: number
          status?: string
          uf?: string
          vizinhas?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "coletas_preco_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      comanda_contadores: {
        Row: {
          barbearia_id: string
          criado_em: string
          id: string
          ultimo: number
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          criado_em?: string
          id?: string
          ultimo?: number
        }
        Update: {
          barbearia_id?: string
          criado_em?: string
          id?: string
          ultimo?: number
        }
        Relationships: [
          {
            foreignKeyName: "comanda_contadores_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      comanda_itens: {
        Row: {
          barbearia_id: string
          barbeiro_id: string | null
          comanda_id: string
          comissao_pct: number | null
          comissao_valor: number | null
          criado_em: string
          desconto: number
          id: string
          nome: string
          preco_unit: number
          promocao_id: string | null
          qtd: number
          ref_id: string
          tipo: string
          total: number
          unidade_id: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          barbeiro_id?: string | null
          comanda_id: string
          comissao_pct?: number | null
          comissao_valor?: number | null
          criado_em?: string
          desconto?: number
          id?: string
          nome: string
          preco_unit: number
          promocao_id?: string | null
          qtd: number
          ref_id: string
          tipo: string
          total: number
          unidade_id: string
        }
        Update: {
          barbearia_id?: string
          barbeiro_id?: string | null
          comanda_id?: string
          comissao_pct?: number | null
          comissao_valor?: number | null
          criado_em?: string
          desconto?: number
          id?: string
          nome?: string
          preco_unit?: number
          promocao_id?: string | null
          qtd?: number
          ref_id?: string
          tipo?: string
          total?: number
          unidade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comanda_itens_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comanda_itens_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comanda_itens_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comanda_itens_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      comandas: {
        Row: {
          agendamento_id: string | null
          barbearia_id: string
          barbeiro_id: string | null
          caixa_id: string | null
          cliente_id: string | null
          cliente_ultimo_anterior: string | null
          criado_em: string
          desconto: number
          desconto_pct: number | null
          fechada_em: string | null
          gorjeta: number
          id: string
          numero: number
          primeira_fechada_em: string | null
          promo_ao_fechar: undefined | null
          promo_ao_reabrir: undefined | null
          promo_chave: string | null
          promo_recusadas: string[]
          status: string
          subtotal: number
          total: number
          unidade_id: string
        }
        ComputedFields: "promo_ao_fechar" | "promo_ao_reabrir"
        Insert: {
          agendamento_id?: string | null
          barbearia_id: string
          barbeiro_id?: string | null
          caixa_id?: string | null
          cliente_id?: string | null
          cliente_ultimo_anterior?: string | null
          criado_em?: string
          desconto?: number
          desconto_pct?: number | null
          fechada_em?: string | null
          gorjeta?: number
          id?: string
          numero: number
          primeira_fechada_em?: string | null
          promo_chave?: string | null
          promo_recusadas?: string[]
          status?: string
          subtotal?: number
          total?: number
          unidade_id: string
        }
        Update: {
          agendamento_id?: string | null
          barbearia_id?: string
          barbeiro_id?: string | null
          caixa_id?: string | null
          cliente_id?: string | null
          cliente_ultimo_anterior?: string | null
          criado_em?: string
          desconto?: number
          desconto_pct?: number | null
          fechada_em?: string | null
          gorjeta?: number
          id?: string
          numero?: number
          primeira_fechada_em?: string | null
          promo_chave?: string | null
          promo_recusadas?: string[]
          status?: string
          subtotal?: number
          total?: number
          unidade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comandas_barbearia_id_agendamento_id_fkey"
            columns: ["barbearia_id", "agendamento_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comandas_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comandas_barbearia_id_caixa_id_fkey"
            columns: ["barbearia_id", "caixa_id"]
            referencedRelation: "caixas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comandas_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comandas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comandas_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      combo_itens: {
        Row: {
          barbearia_id: string
          combo_id: string
          criado_em: string
          id: string
          servico_id: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          combo_id: string
          criado_em?: string
          id?: string
          servico_id: string
        }
        Update: {
          barbearia_id?: string
          combo_id?: string
          criado_em?: string
          id?: string
          servico_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "combo_itens_barbearia_id_combo_id_fkey"
            columns: ["barbearia_id", "combo_id"]
            referencedRelation: "servicos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "combo_itens_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "combo_itens_barbearia_id_servico_id_fkey"
            columns: ["barbearia_id", "servico_id"]
            referencedRelation: "servicos"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      comissoes: {
        Row: {
          assinatura_uso_id: string | null
          barbearia_id: string
          barbeiro_id: string
          cobranca_id: string | null
          comanda_id: string | null
          comanda_item_id: string | null
          competencia: string
          criado_em: string
          descricao: string | null
          estornado_em: string | null
          fechamento_id: string | null
          id: string
          meta_id: string | null
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          assinatura_uso_id?: string | null
          barbearia_id: string
          barbeiro_id: string
          cobranca_id?: string | null
          comanda_id?: string | null
          comanda_item_id?: string | null
          competencia?: string
          criado_em?: string
          descricao?: string | null
          estornado_em?: string | null
          fechamento_id?: string | null
          id?: string
          meta_id?: string | null
          tipo: string
          valor: number
        }
        Update: {
          assinatura_uso_id?: string | null
          barbearia_id?: string
          barbeiro_id?: string
          cobranca_id?: string | null
          comanda_id?: string | null
          comanda_item_id?: string | null
          competencia?: string
          criado_em?: string
          descricao?: string | null
          estornado_em?: string | null
          fechamento_id?: string | null
          id?: string
          meta_id?: string | null
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissoes_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comissoes_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comissoes_barbearia_id_fechamento_id_fkey"
            columns: ["barbearia_id", "fechamento_id"]
            referencedRelation: "fechamentos_comissao"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comissoes_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_barbearia_id_meta_id_fkey"
            columns: ["barbearia_id", "meta_id"]
            referencedRelation: "metas"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      concorrentes: {
        Row: {
          bairro: string | null
          barbearia_id: string
          criado_em: string
          id: string
          nome: string
          precos: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          barbearia_id: string
          criado_em?: string
          id?: string
          nome: string
          precos?: NonNullable<Json>
        }
        Update: {
          bairro?: string | null
          barbearia_id?: string
          criado_em?: string
          id?: string
          nome?: string
          precos?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "concorrentes_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      conexoes_whatsapp: {
        Row: {
          barbearia_id: string
          barbeiro_id: string | null
          conectada_em: string | null
          criado_em: string
          id: string
          instancia: string
          jeito_de_falar: Json | null
          limite_proativo_dia: number
          modo_ia: string
          numero: string | null
          proximo_envio_em: string | null
          status: string
          unidade_id: string | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          barbeiro_id?: string | null
          conectada_em?: string | null
          criado_em?: string
          id?: string
          instancia: string
          jeito_de_falar?: Json | null
          limite_proativo_dia?: number
          modo_ia?: string
          numero?: string | null
          proximo_envio_em?: string | null
          status?: string
          unidade_id?: string | null
        }
        Update: {
          barbearia_id?: string
          barbeiro_id?: string | null
          conectada_em?: string | null
          criado_em?: string
          id?: string
          instancia?: string
          jeito_de_falar?: Json | null
          limite_proativo_dia?: number
          modo_ia?: string
          numero?: string | null
          proximo_envio_em?: string | null
          status?: string
          unidade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conexoes_whatsapp_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "conexoes_whatsapp_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conexoes_whatsapp_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      config: {
        Row: {
          barbearia_id: string
          chave: string
          criado_em: string
          id: string
          valor: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          chave: string
          criado_em?: string
          id?: string
          valor: NonNullable<Json>
        }
        Update: {
          barbearia_id?: string
          chave?: string
          criado_em?: string
          id?: string
          valor?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "config_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      conversas: {
        Row: {
          aguardando_humano: boolean
          barbearia_id: string
          classificacao: string
          cliente_id: string | null
          conexao_id: string
          contato_pessoal: boolean
          criado_em: string
          ia_pausada_ate: string | null
          id: string
          nome_contato: string | null
          pausa_mensagem_id: string | null
          telefone: string
          ultima_mensagem_em: string | null
          unidade_id: string | null
        }
        ComputedFields: never
        Insert: {
          aguardando_humano?: boolean
          barbearia_id: string
          classificacao?: string
          cliente_id?: string | null
          conexao_id: string
          contato_pessoal?: boolean
          criado_em?: string
          ia_pausada_ate?: string | null
          id?: string
          nome_contato?: string | null
          pausa_mensagem_id?: string | null
          telefone: string
          ultima_mensagem_em?: string | null
          unidade_id?: string | null
        }
        Update: {
          aguardando_humano?: boolean
          barbearia_id?: string
          classificacao?: string
          cliente_id?: string | null
          conexao_id?: string
          contato_pessoal?: boolean
          criado_em?: string
          ia_pausada_ate?: string | null
          id?: string
          nome_contato?: string | null
          pausa_mensagem_id?: string | null
          telefone?: string
          ultima_mensagem_em?: string | null
          unidade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversas_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "conversas_barbearia_id_conexao_id_fkey"
            columns: ["barbearia_id", "conexao_id"]
            referencedRelation: "conexoes_whatsapp"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "conversas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversas_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      convites: {
        Row: {
          barbearia_id: string
          barbeiro_id: string | null
          criado_em: string
          criado_por: string
          expira_em: string
          id: string
          papel: string
          revogado_em: string | null
          token_hash: string
          usado_em: string | null
          usado_por: string | null
          convite_valido: boolean | null
        }
        ComputedFields: "convite_valido"
        Insert: {
          barbearia_id: string
          barbeiro_id?: string | null
          criado_em?: string
          criado_por: string
          expira_em?: string
          id?: string
          papel: string
          revogado_em?: string | null
          token_hash: string
          usado_em?: string | null
          usado_por?: string | null
        }
        Update: {
          barbearia_id?: string
          barbeiro_id?: string | null
          criado_em?: string
          criado_por?: string
          expira_em?: string
          id?: string
          papel?: string
          revogado_em?: string | null
          token_hash?: string
          usado_em?: string | null
          usado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "convites_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "convites_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      despesas: {
        Row: {
          barbearia_id: string
          cancelada_em: string | null
          categoria: string
          criado_em: string
          data: string
          descricao: string | null
          id: string
          origem_id: string | null
          pago_em: string | null
          recorrente: boolean
          unidade_id: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          cancelada_em?: string | null
          categoria: string
          criado_em?: string
          data: string
          descricao?: string | null
          id?: string
          origem_id?: string | null
          pago_em?: string | null
          recorrente?: boolean
          unidade_id?: string | null
          valor: number
        }
        Update: {
          barbearia_id?: string
          cancelada_em?: string | null
          categoria?: string
          criado_em?: string
          data?: string
          descricao?: string | null
          id?: string
          origem_id?: string | null
          pago_em?: string | null
          recorrente?: boolean
          unidade_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "despesas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "despesas_origem_id_fkey"
            columns: ["origem_id"]
            referencedRelation: "despesas"
            referencedColumns: ["id"]
          },
        ]
      }
      dinheiro_recuperado: {
        Row: {
          agendamento_id: string
          barbearia_id: string
          confirmado: boolean
          confirmado_em: string | null
          criado_em: string
          id: string
          origem: string
          unidade_id: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          agendamento_id: string
          barbearia_id: string
          confirmado?: boolean
          confirmado_em?: string | null
          criado_em?: string
          id?: string
          origem: string
          unidade_id?: string | null
          valor?: number
        }
        Update: {
          agendamento_id?: string
          barbearia_id?: string
          confirmado?: boolean
          confirmado_em?: string | null
          criado_em?: string
          id?: string
          origem?: string
          unidade_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "dinheiro_recuperado_barbearia_id_agendamento_id_fkey"
            columns: ["barbearia_id", "agendamento_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "dinheiro_recuperado_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dinheiro_recuperado_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      dono_chat: {
        Row: {
          acao_executada: Json | null
          barbearia_id: string
          criado_em: string
          id: string
          papel: string
          texto: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao_executada?: Json | null
          barbearia_id: string
          criado_em?: string
          id?: string
          papel: string
          texto: string
          user_id?: string | null
        }
        Update: {
          acao_executada?: Json | null
          barbearia_id?: string
          criado_em?: string
          id?: string
          papel?: string
          texto?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dono_chat_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_movimentos: {
        Row: {
          barbearia_id: string
          comanda_id: string | null
          criado_em: string
          custo: number | null
          id: string
          motivo: string | null
          produto_id: string
          qtd: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          comanda_id?: string | null
          criado_em?: string
          custo?: number | null
          id?: string
          motivo?: string | null
          produto_id: string
          qtd: number
          tipo: string
        }
        Update: {
          barbearia_id?: string
          comanda_id?: string | null
          criado_em?: string
          custo?: number | null
          id?: string
          motivo?: string | null
          produto_id?: string
          qtd?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "estoque_movimentos_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "estoque_movimentos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentos_barbearia_id_produto_id_fkey"
            columns: ["barbearia_id", "produto_id"]
            referencedRelation: "produtos"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      eventos_webhook: {
        Row: {
          barbearia_id: string | null
          corpo: Json | null
          criado_em: string
          evento_id: string
          id: string
          origem: string
          processado: boolean
        }
        ComputedFields: never
        Insert: {
          barbearia_id?: string | null
          corpo?: Json | null
          criado_em?: string
          evento_id: string
          id?: string
          origem: string
          processado?: boolean
        }
        Update: {
          barbearia_id?: string | null
          corpo?: Json | null
          criado_em?: string
          evento_id?: string
          id?: string
          origem?: string
          processado?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "eventos_webhook_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      fechamentos_comissao: {
        Row: {
          aluguel: number
          barbearia_id: string
          barbeiro_id: string
          comissao: number
          criado_em: string
          fim: string
          gorjetas: number
          id: string
          inicio: string
          liquido: number
          pago_em: string
          pago_por: string | null
          salario: number
          vales: number
        }
        ComputedFields: never
        Insert: {
          aluguel?: number
          barbearia_id: string
          barbeiro_id: string
          comissao?: number
          criado_em?: string
          fim: string
          gorjetas?: number
          id?: string
          inicio: string
          liquido?: number
          pago_em?: string
          pago_por?: string | null
          salario?: number
          vales?: number
        }
        Update: {
          aluguel?: number
          barbearia_id?: string
          barbeiro_id?: string
          comissao?: number
          criado_em?: string
          fim?: string
          gorjetas?: number
          id?: string
          inicio?: string
          liquido?: number
          pago_em?: string
          pago_por?: string | null
          salario?: number
          vales?: number
        }
        Relationships: [
          {
            foreignKeyName: "fechamentos_comissao_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "fechamentos_comissao_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      fila: {
        Row: {
          agendamento_id: string | null
          barbearia_id: string
          barbeiro_id: string | null
          barbeiro_preferido_id: string | null
          chamado_em: string | null
          cliente_id: string | null
          criado_em: string
          entrou_em: string
          id: string
          nome: string
          origem: string
          previsao_min: number | null
          servico_id: string
          status: string
          telefone: string | null
          unidade_id: string
        }
        ComputedFields: never
        Insert: {
          agendamento_id?: string | null
          barbearia_id: string
          barbeiro_id?: string | null
          barbeiro_preferido_id?: string | null
          chamado_em?: string | null
          cliente_id?: string | null
          criado_em?: string
          entrou_em?: string
          id?: string
          nome: string
          origem?: string
          previsao_min?: number | null
          servico_id: string
          status?: string
          telefone?: string | null
          unidade_id: string
        }
        Update: {
          agendamento_id?: string | null
          barbearia_id?: string
          barbeiro_id?: string | null
          barbeiro_preferido_id?: string | null
          chamado_em?: string | null
          cliente_id?: string | null
          criado_em?: string
          entrou_em?: string
          id?: string
          nome?: string
          origem?: string
          previsao_min?: number | null
          servico_id?: string
          status?: string
          telefone?: string | null
          unidade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fila_barbearia_id_agendamento_id_fkey"
            columns: ["barbearia_id", "agendamento_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "fila_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "fila_barbearia_id_barbeiro_preferido_id_fkey"
            columns: ["barbearia_id", "barbeiro_preferido_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "fila_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "fila_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_barbearia_id_servico_id_fkey"
            columns: ["barbearia_id", "servico_id"]
            referencedRelation: "servicos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "fila_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      fila_envio: {
        Row: {
          agendamento_id: string | null
          agendar_para: string
          barbearia_id: string
          chave: string | null
          cliente_id: string | null
          conexao_id: string
          criado_em: string
          enviado_em: string | null
          erro: string | null
          expira_em: string | null
          id: string
          motivo: string
          proativa: boolean
          status: string
          telefone: string
          tentativas: number
          texto: string
          travado_em: string | null
          unidade_id: string | null
          wa_id: string | null
        }
        ComputedFields: never
        Insert: {
          agendamento_id?: string | null
          agendar_para?: string
          barbearia_id: string
          chave?: string | null
          cliente_id?: string | null
          conexao_id: string
          criado_em?: string
          enviado_em?: string | null
          erro?: string | null
          expira_em?: string | null
          id?: string
          motivo: string
          proativa: boolean
          status?: string
          telefone: string
          tentativas?: number
          texto: string
          travado_em?: string | null
          unidade_id?: string | null
          wa_id?: string | null
        }
        Update: {
          agendamento_id?: string | null
          agendar_para?: string
          barbearia_id?: string
          chave?: string | null
          cliente_id?: string | null
          conexao_id?: string
          criado_em?: string
          enviado_em?: string | null
          erro?: string | null
          expira_em?: string | null
          id?: string
          motivo?: string
          proativa?: boolean
          status?: string
          telefone?: string
          tentativas?: number
          texto?: string
          travado_em?: string | null
          unidade_id?: string | null
          wa_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fila_envio_barbearia_id_agendamento_id_fkey"
            columns: ["barbearia_id", "agendamento_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "fila_envio_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "fila_envio_barbearia_id_conexao_id_fkey"
            columns: ["barbearia_id", "conexao_id"]
            referencedRelation: "conexoes_whatsapp"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "fila_envio_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_envio_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      horarios_trabalho: {
        Row: {
          barbearia_id: string
          barbeiro_id: string
          criado_em: string
          dia_semana: number
          fim: string
          id: string
          inicio: string
          pausa_fim: string | null
          pausa_inicio: string | null
          unidade_id: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          barbeiro_id: string
          criado_em?: string
          dia_semana: number
          fim: string
          id?: string
          inicio: string
          pausa_fim?: string | null
          pausa_inicio?: string | null
          unidade_id: string
        }
        Update: {
          barbearia_id?: string
          barbeiro_id?: string
          criado_em?: string
          dia_semana?: number
          fim?: string
          id?: string
          inicio?: string
          pausa_fim?: string | null
          pausa_inicio?: string | null
          unidade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "horarios_trabalho_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "horarios_trabalho_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "horarios_trabalho_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      ia_config: {
        Row: {
          barbearia_id: string
          criado_em: string
          id: string
          jeito_de_falar: NonNullable<Json>
          nome_atendente: string
          regras: NonNullable<Json>
          silencio_fim: string
          silencio_inicio: string
          tom: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          criado_em?: string
          id?: string
          jeito_de_falar?: NonNullable<Json>
          nome_atendente?: string
          regras?: NonNullable<Json>
          silencio_fim?: string
          silencio_inicio?: string
          tom?: string
        }
        Update: {
          barbearia_id?: string
          criado_em?: string
          id?: string
          jeito_de_falar?: NonNullable<Json>
          nome_atendente?: string
          regras?: NonNullable<Json>
          silencio_fim?: string
          silencio_inicio?: string
          tom?: string
        }
        Relationships: [
          {
            foreignKeyName: "ia_config_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      ia_prompts: {
        Row: {
          ativo: boolean
          barbearia_id: string | null
          chave: string
          criado_em: string
          criado_por: string | null
          id: string
          texto: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          barbearia_id?: string | null
          chave: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          texto: string
          versao: number
        }
        Update: {
          ativo?: boolean
          barbearia_id?: string | null
          chave?: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          texto?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "ia_prompts_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      ia_uso: {
        Row: {
          barbearia_id: string
          criado_em: string
          custo: number
          dia: string
          id: string
          tipo: string
          tokens_entrada: number
          tokens_saida: number
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          criado_em?: string
          custo?: number
          dia: string
          id?: string
          tipo: string
          tokens_entrada?: number
          tokens_saida?: number
        }
        Update: {
          barbearia_id?: string
          criado_em?: string
          custo?: number
          dia?: string
          id?: string
          tipo?: string
          tokens_entrada?: number
          tokens_saida?: number
        }
        Relationships: [
          {
            foreignKeyName: "ia_uso_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      indicacoes: {
        Row: {
          barbearia_id: string
          comanda_id: string | null
          criado_em: string
          id: string
          indicado_id: string
          indicador_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          comanda_id?: string | null
          criado_em?: string
          id?: string
          indicado_id: string
          indicador_id: string
          status?: string
        }
        Update: {
          barbearia_id?: string
          comanda_id?: string | null
          criado_em?: string
          id?: string
          indicado_id?: string
          indicador_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "indicacoes_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "indicacoes_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "indicacoes_barbearia_id_indicado_id_fkey"
            columns: ["barbearia_id", "indicado_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "indicacoes_barbearia_id_indicador_id_fkey"
            columns: ["barbearia_id", "indicador_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      leituras: {
        Row: {
          amostras: Json
          barbearia_id: string
          clientes_novos: number
          concluida_em: string | null
          conexao_id: string
          criado_em: string
          decisao: string | null
          falhas: number
          id: string
          lidas: number
          mensagens: number
          oportunidades: number
          origem: string
          pessoais: number
          rascunho: Json | null
          recebida_em: string | null
          sem_numero: number
          status: string
          total: number
          trava_ate: string | null
        }
        ComputedFields: never
        Insert: {
          amostras?: Json
          barbearia_id: string
          clientes_novos?: number
          concluida_em?: string | null
          conexao_id: string
          criado_em?: string
          decisao?: string | null
          falhas?: number
          id?: string
          lidas?: number
          mensagens?: number
          oportunidades?: number
          origem: string
          pessoais?: number
          rascunho?: Json | null
          recebida_em?: string | null
          sem_numero?: number
          status?: string
          total?: number
          trava_ate?: string | null
        }
        Update: {
          amostras?: Json
          barbearia_id?: string
          clientes_novos?: number
          concluida_em?: string | null
          conexao_id?: string
          criado_em?: string
          decisao?: string | null
          falhas?: number
          id?: string
          lidas?: number
          mensagens?: number
          oportunidades?: number
          origem?: string
          pessoais?: number
          rascunho?: Json | null
          recebida_em?: string | null
          sem_numero?: number
          status?: string
          total?: number
          trava_ate?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leituras_barbearia_id_conexao_id_fkey"
            columns: ["barbearia_id", "conexao_id"]
            referencedRelation: "conexoes_whatsapp"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "leituras_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      link_codigos: {
        Row: {
          agendamento_id: string
          barbearia_id: string
          codigo_hash: string
          criado_em: string
          id: string
        }
        ComputedFields: never
        Insert: {
          agendamento_id: string
          barbearia_id: string
          codigo_hash: string
          criado_em?: string
          id?: string
        }
        Update: {
          agendamento_id?: string
          barbearia_id?: string
          codigo_hash?: string
          criado_em?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "link_codigos_barbearia_id_agendamento_id_fkey"
            columns: ["barbearia_id", "agendamento_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "link_codigos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      link_envios: {
        Row: {
          barbearia_id: string
          criado_em: string
          id: string
          ip_hash: string
          tel_hash: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          criado_em?: string
          id?: string
          ip_hash: string
          tel_hash: string
        }
        Update: {
          barbearia_id?: string
          criado_em?: string
          id?: string
          ip_hash?: string
          tel_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "link_envios_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      link_otp: {
        Row: {
          barbearia_id: string
          bloqueado_ate: string | null
          codigo_hash: string | null
          criado_em: string
          dia_inicio: string
          enviado_em: string | null
          erros: number
          erros_dia: number
          expira_em: string | null
          id: string
          tel_hash: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          bloqueado_ate?: string | null
          codigo_hash?: string | null
          criado_em?: string
          dia_inicio?: string
          enviado_em?: string | null
          erros?: number
          erros_dia?: number
          expira_em?: string | null
          id?: string
          tel_hash: string
        }
        Update: {
          barbearia_id?: string
          bloqueado_ate?: string | null
          codigo_hash?: string | null
          criado_em?: string
          dia_inicio?: string
          enviado_em?: string | null
          erros?: number
          erros_dia?: number
          expira_em?: string | null
          id?: string
          tel_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "link_otp_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      link_sessoes: {
        Row: {
          barbearia_id: string
          criado_em: string
          expira_em: string
          id: string
          telefone: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          criado_em?: string
          expira_em: string
          id?: string
          telefone: string
          token_hash: string
        }
        Update: {
          barbearia_id?: string
          criado_em?: string
          expira_em?: string
          id?: string
          telefone?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "link_sessoes_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      link_tentativas: {
        Row: {
          acao: string
          barbearia_id: string
          chave: string
          criado_em: string
          id: number
        }
        ComputedFields: never
        Insert: {
          acao: string
          barbearia_id: string
          chave: string
          criado_em?: string
          id?: never
        }
        Update: {
          acao?: string
          barbearia_id?: string
          chave?: string
          criado_em?: string
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "link_tentativas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      logs_erro: {
        Row: {
          barbearia_id: string
          contexto: Json | null
          criado_em: string
          funcao: string
          id: string
          mensagem: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          contexto?: Json | null
          criado_em?: string
          funcao: string
          id?: string
          mensagem: string
        }
        Update: {
          barbearia_id?: string
          contexto?: Json | null
          criado_em?: string
          funcao?: string
          id?: string
          mensagem?: string
        }
        Relationships: [
          {
            foreignKeyName: "logs_erro_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      membros: {
        Row: {
          barbearia_id: string
          barbeiro_id: string | null
          criado_em: string
          id: string
          papel: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          barbeiro_id?: string | null
          criado_em?: string
          id?: string
          papel: string
          user_id: string
        }
        Update: {
          barbearia_id?: string
          barbeiro_id?: string | null
          criado_em?: string
          id?: string
          papel?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membros_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "membros_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      mensagens: {
        Row: {
          autor: string
          barbearia_id: string
          conexao_id: string
          conversa_id: string
          criado_em: string
          direcao: string
          id: string
          midia_url: string | null
          texto: string | null
          tipo: string
          unidade_id: string | null
          wa_id: string | null
        }
        ComputedFields: never
        Insert: {
          autor: string
          barbearia_id: string
          conexao_id: string
          conversa_id: string
          criado_em?: string
          direcao: string
          id?: string
          midia_url?: string | null
          texto?: string | null
          tipo?: string
          unidade_id?: string | null
          wa_id?: string | null
        }
        Update: {
          autor?: string
          barbearia_id?: string
          conexao_id?: string
          conversa_id?: string
          criado_em?: string
          direcao?: string
          id?: string
          midia_url?: string | null
          texto?: string | null
          tipo?: string
          unidade_id?: string | null
          wa_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_barbearia_id_conversa_id_fkey"
            columns: ["barbearia_id", "conversa_id"]
            referencedRelation: "conversas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "mensagens_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      mentor_indicadores: {
        Row: {
          barbearia_id: string
          bebidas_por_100: number | null
          comandas: number
          combos_pct: number | null
          criado_em: string
          data: string
          faltas_pct: number | null
          faturamento: number | null
          id: string
          janela: number
          novos: number | null
          ocupacao: number | null
          preco_regiao_pct: number | null
          produtos_por_100: number | null
          retorno_pct: number | null
          saiu_agendado_pct: number | null
          ticket_medio: number | null
          ticket_sobre_corte: number | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          bebidas_por_100?: number | null
          comandas?: number
          combos_pct?: number | null
          criado_em?: string
          data: string
          faltas_pct?: number | null
          faturamento?: number | null
          id?: string
          janela: number
          novos?: number | null
          ocupacao?: number | null
          preco_regiao_pct?: number | null
          produtos_por_100?: number | null
          retorno_pct?: number | null
          saiu_agendado_pct?: number | null
          ticket_medio?: number | null
          ticket_sobre_corte?: number | null
        }
        Update: {
          barbearia_id?: string
          bebidas_por_100?: number | null
          comandas?: number
          combos_pct?: number | null
          criado_em?: string
          data?: string
          faltas_pct?: number | null
          faturamento?: number | null
          id?: string
          janela?: number
          novos?: number | null
          ocupacao?: number | null
          preco_regiao_pct?: number | null
          produtos_por_100?: number | null
          retorno_pct?: number | null
          saiu_agendado_pct?: number | null
          ticket_medio?: number | null
          ticket_sobre_corte?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "mentor_indicadores_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_missoes: {
        Row: {
          barbearia_id: string
          base: number
          criado_em: string
          id: string
          indicador: string
          meta: number
          resultado: number | null
          semana: string
          status: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          base: number
          criado_em?: string
          id?: string
          indicador: string
          meta: number
          resultado?: number | null
          semana: string
          status?: string
          titulo: string
        }
        Update: {
          barbearia_id?: string
          base?: number
          criado_em?: string
          id?: string
          indicador?: string
          meta?: number
          resultado?: number | null
          semana?: string
          status?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_missoes_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_notas: {
        Row: {
          barbearia_id: string
          criado_em: string
          data: string
          detalhes: NonNullable<Json>
          id: string
          maior_furo: string | null
          nota: number | null
          perda_estimada: number | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          criado_em?: string
          data: string
          detalhes?: NonNullable<Json>
          id?: string
          maior_furo?: string | null
          nota?: number | null
          perda_estimada?: number | null
        }
        Update: {
          barbearia_id?: string
          criado_em?: string
          data?: string
          detalhes?: NonNullable<Json>
          id?: string
          maior_furo?: string | null
          nota?: number | null
          perda_estimada?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "mentor_notas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_referencias: {
        Row: {
          amostra: number | null
          coletado_em: string
          conferido_em: string | null
          criado_em: string
          escopo: string
          faixa_max: number | null
          faixa_min: number | null
          fonte: string
          forca: string
          id: string
          indicador: string
          local: string
          observacao: string | null
          url: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          amostra?: number | null
          coletado_em: string
          conferido_em?: string | null
          criado_em?: string
          escopo: string
          faixa_max?: number | null
          faixa_min?: number | null
          fonte: string
          forca: string
          id?: string
          indicador: string
          local: string
          observacao?: string | null
          url: string
          valor?: number | null
        }
        Update: {
          amostra?: number | null
          coletado_em?: string
          conferido_em?: string | null
          criado_em?: string
          escopo?: string
          faixa_max?: number | null
          faixa_min?: number | null
          fonte?: string
          forca?: string
          id?: string
          indicador?: string
          local?: string
          observacao?: string | null
          url?: string
          valor?: number | null
        }
        Relationships: []
      }
      metas: {
        Row: {
          alvo: number
          barbearia_id: string
          barbeiro_id: string | null
          criado_em: string
          escopo: string
          fim: string
          id: string
          inicio: string
          premio: number
          servico_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          alvo: number
          barbearia_id: string
          barbeiro_id?: string | null
          criado_em?: string
          escopo: string
          fim: string
          id?: string
          inicio: string
          premio?: number
          servico_id?: string | null
          tipo: string
        }
        Update: {
          alvo?: number
          barbearia_id?: string
          barbeiro_id?: string | null
          criado_em?: string
          escopo?: string
          fim?: string
          id?: string
          inicio?: string
          premio?: number
          servico_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "metas_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "metas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_barbearia_id_servico_id_fkey"
            columns: ["barbearia_id", "servico_id"]
            referencedRelation: "servicos"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      oportunidades: {
        Row: {
          agendamento_id: string | null
          barbearia_id: string
          cliente_id: string | null
          conexao_id: string
          conversa_em: string
          criado_em: string
          enviada_em: string | null
          id: string
          leitura_id: string | null
          mensagem: string
          motivo: string
          nome: string | null
          servico_id: string | null
          status: string
          telefone: string
          tipo: string
          unidade_id: string | null
        }
        ComputedFields: never
        Insert: {
          agendamento_id?: string | null
          barbearia_id: string
          cliente_id?: string | null
          conexao_id: string
          conversa_em: string
          criado_em?: string
          enviada_em?: string | null
          id?: string
          leitura_id?: string | null
          mensagem: string
          motivo: string
          nome?: string | null
          servico_id?: string | null
          status?: string
          telefone: string
          tipo: string
          unidade_id?: string | null
        }
        Update: {
          agendamento_id?: string | null
          barbearia_id?: string
          cliente_id?: string | null
          conexao_id?: string
          conversa_em?: string
          criado_em?: string
          enviada_em?: string | null
          id?: string
          leitura_id?: string | null
          mensagem?: string
          motivo?: string
          nome?: string | null
          servico_id?: string | null
          status?: string
          telefone?: string
          tipo?: string
          unidade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "oportunidades_barbearia_id_agendamento_id_fkey"
            columns: ["barbearia_id", "agendamento_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "oportunidades_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "oportunidades_barbearia_id_conexao_id_fkey"
            columns: ["barbearia_id", "conexao_id"]
            referencedRelation: "conexoes_whatsapp"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "oportunidades_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oportunidades_barbearia_id_servico_id_fkey"
            columns: ["barbearia_id", "servico_id"]
            referencedRelation: "servicos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "oportunidades_leitura_id_fkey"
            columns: ["leitura_id"]
            referencedRelation: "leituras"
            referencedColumns: ["id"]
          },
        ]
      }
      pacotes: {
        Row: {
          ativo: boolean
          barbearia_id: string
          criado_em: string
          id: string
          nome: string
          preco: number
          qtd: number
          servicos: string[]
          validade_dias: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          barbearia_id: string
          criado_em?: string
          id?: string
          nome: string
          preco: number
          qtd: number
          servicos: string[]
          validade_dias?: number
        }
        Update: {
          ativo?: boolean
          barbearia_id?: string
          criado_em?: string
          id?: string
          nome?: string
          preco?: number
          qtd?: number
          servicos?: string[]
          validade_dias?: number
        }
        Relationships: [
          {
            foreignKeyName: "pacotes_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      pacotes_cliente: {
        Row: {
          barbearia_id: string
          cliente_id: string
          criado_em: string
          expira_em: string
          id: string
          pacote_id: string
          saldo: number
          servicos: string[]
          valor_unit: number
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          cliente_id: string
          criado_em?: string
          expira_em: string
          id?: string
          pacote_id: string
          saldo: number
          servicos: string[]
          valor_unit: number
        }
        Update: {
          barbearia_id?: string
          cliente_id?: string
          criado_em?: string
          expira_em?: string
          id?: string
          pacote_id?: string
          saldo?: number
          servicos?: string[]
          valor_unit?: number
        }
        Relationships: [
          {
            foreignKeyName: "pacotes_cliente_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "pacotes_cliente_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pacotes_cliente_barbearia_id_pacote_id_fkey"
            columns: ["barbearia_id", "pacote_id"]
            referencedRelation: "pacotes"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      pag_conexoes: {
        Row: {
          barbearia_id: string
          conta: string | null
          criado_em: string
          expira_em: string | null
          id: string
          provedor: string
          refresh_cifrado: string | null
          status: string
          token_cifrado: string | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          conta?: string | null
          criado_em?: string
          expira_em?: string | null
          id?: string
          provedor: string
          refresh_cifrado?: string | null
          status?: string
          token_cifrado?: string | null
        }
        Update: {
          barbearia_id?: string
          conta?: string | null
          criado_em?: string
          expira_em?: string | null
          id?: string
          provedor?: string
          refresh_cifrado?: string | null
          status?: string
          token_cifrado?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pag_conexoes_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      pagamentos: {
        Row: {
          barbearia_id: string
          cobranca_id: string | null
          comanda_id: string
          criado_em: string
          forma: string
          id: string
          ref_id: string | null
          taxa: number
          unidade_id: string
          unidades: number | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          cobranca_id?: string | null
          comanda_id: string
          criado_em?: string
          forma: string
          id?: string
          ref_id?: string | null
          taxa?: number
          unidade_id: string
          unidades?: number | null
          valor: number
        }
        Update: {
          barbearia_id?: string
          cobranca_id?: string | null
          comanda_id?: string
          criado_em?: string
          forma?: string
          id?: string
          ref_id?: string | null
          taxa?: number
          unidade_id?: string
          unidades?: number | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "pagamentos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      pesquisas: {
        Row: {
          agendamento_id: string | null
          barbearia_id: string
          barbeiro_id: string | null
          cliente_id: string | null
          comanda_id: string
          comentario: string | null
          criado_em: string
          id: string
          nota: number | null
          respondida_em: string | null
          unidade_id: string | null
        }
        ComputedFields: never
        Insert: {
          agendamento_id?: string | null
          barbearia_id: string
          barbeiro_id?: string | null
          cliente_id?: string | null
          comanda_id: string
          comentario?: string | null
          criado_em?: string
          id?: string
          nota?: number | null
          respondida_em?: string | null
          unidade_id?: string | null
        }
        Update: {
          agendamento_id?: string | null
          barbearia_id?: string
          barbeiro_id?: string | null
          cliente_id?: string | null
          comanda_id?: string
          comentario?: string | null
          criado_em?: string
          id?: string
          nota?: number | null
          respondida_em?: string | null
          unidade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pesquisas_barbearia_id_agendamento_id_fkey"
            columns: ["barbearia_id", "agendamento_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "pesquisas_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "pesquisas_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "pesquisas_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "pesquisas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pesquisas_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      planos_clube: {
        Row: {
          ativo: boolean
          barbearia_id: string
          beneficios: NonNullable<Json>
          criado_em: string
          id: string
          nome: string
          periodicidade: string
          preco: number
          repasse_barbeiro: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          barbearia_id: string
          beneficios: NonNullable<Json>
          criado_em?: string
          id?: string
          nome: string
          periodicidade?: string
          preco: number
          repasse_barbeiro?: NonNullable<Json>
        }
        Update: {
          ativo?: boolean
          barbearia_id?: string
          beneficios?: NonNullable<Json>
          criado_em?: string
          id?: string
          nome?: string
          periodicidade?: string
          preco?: number
          repasse_barbeiro?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "planos_clube_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      politicas: {
        Row: {
          antecedencia_cancelamento_h: number
          barbearia_id: string
          criado_em: string
          exigir_sinal_quando: string
          id: string
          isentos: string[]
          picos: NonNullable<Json>
          sinal_no_prazo: string
          sinal_pct: number
          sinal_valor: number | null
          taxa_falta: number
        }
        ComputedFields: never
        Insert: {
          antecedencia_cancelamento_h?: number
          barbearia_id: string
          criado_em?: string
          exigir_sinal_quando?: string
          id?: string
          isentos?: string[]
          picos?: NonNullable<Json>
          sinal_no_prazo?: string
          sinal_pct?: number
          sinal_valor?: number | null
          taxa_falta?: number
        }
        Update: {
          antecedencia_cancelamento_h?: number
          barbearia_id?: string
          criado_em?: string
          exigir_sinal_quando?: string
          id?: string
          isentos?: string[]
          picos?: NonNullable<Json>
          sinal_no_prazo?: string
          sinal_pct?: number
          sinal_valor?: number | null
          taxa_falta?: number
        }
        Relationships: [
          {
            foreignKeyName: "politicas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      precos_regiao: {
        Row: {
          bairro: string | null
          barbearia_nome: string
          cidade: string
          coletado_em: string
          criado_em: string
          fonte_url: string
          id: string
          preco: number
          servico_padrao: string
          uf: string
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          barbearia_nome: string
          cidade: string
          coletado_em: string
          criado_em?: string
          fonte_url: string
          id?: string
          preco: number
          servico_padrao: string
          uf: string
        }
        Update: {
          bairro?: string | null
          barbearia_nome?: string
          cidade?: string
          coletado_em?: string
          criado_em?: string
          fonte_url?: string
          id?: string
          preco?: number
          servico_padrao?: string
          uf?: string
        }
        Relationships: []
      }
      produtos: {
        Row: {
          ativo: boolean
          barbearia_id: string
          categoria: string
          comissao_pct: number | null
          criado_em: string
          custo: number | null
          estoque_atual: number
          estoque_minimo: number
          id: string
          nome: string
          preco: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          barbearia_id: string
          categoria?: string
          comissao_pct?: number | null
          criado_em?: string
          custo?: number | null
          estoque_atual?: number
          estoque_minimo?: number
          id?: string
          nome: string
          preco: number
        }
        Update: {
          ativo?: boolean
          barbearia_id?: string
          categoria?: string
          comissao_pct?: number | null
          criado_em?: string
          custo?: number | null
          estoque_atual?: number
          estoque_minimo?: number
          id?: string
          nome?: string
          preco?: number
        }
        Relationships: [
          {
            foreignKeyName: "produtos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_pecas_pedidas: {
        Row: {
          barbearia_id: string
          criado_em: string
          id: string
          peca_sugerida: string | null
          resolvido: boolean
          texto_do_dono: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          criado_em?: string
          id?: string
          peca_sugerida?: string | null
          resolvido?: boolean
          texto_do_dono: string
        }
        Update: {
          barbearia_id?: string
          criado_em?: string
          id?: string
          peca_sugerida?: string | null
          resolvido?: boolean
          texto_do_dono?: string
        }
        Relationships: [
          {
            foreignKeyName: "promo_pecas_pedidas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      promocao_modelos: {
        Row: {
          categoria: string
          criado_em: string
          descricao: string
          destino: string | null
          disponivel: boolean
          id: string
          motivo_indisponivel: string | null
          nome: string
          numero: number
          pede: Json
          regra: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          categoria?: string
          criado_em?: string
          descricao: string
          destino?: string | null
          disponivel?: boolean
          id?: string
          motivo_indisponivel?: string | null
          nome: string
          numero: number
          pede?: Json
          regra: NonNullable<Json>
        }
        Update: {
          categoria?: string
          criado_em?: string
          descricao?: string
          destino?: string | null
          disponivel?: boolean
          id?: string
          motivo_indisponivel?: string | null
          nome?: string
          numero?: number
          pede?: Json
          regra?: NonNullable<Json>
        }
        Relationships: []
      }
      promocao_premios: {
        Row: {
          aplicacao: Json | null
          barbearia_id: string
          cliente_id: string
          comanda_origem_id: string | null
          comanda_uso_id: string | null
          criado_em: string
          expira_em: string | null
          id: string
          na_hora: boolean
          promocao_id: string
          status: string
          tipo: string
          usado_em: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          aplicacao?: Json | null
          barbearia_id: string
          cliente_id: string
          comanda_origem_id?: string | null
          comanda_uso_id?: string | null
          criado_em?: string
          expira_em?: string | null
          id?: string
          na_hora?: boolean
          promocao_id: string
          status?: string
          tipo: string
          usado_em?: string | null
          valor?: number
        }
        Update: {
          aplicacao?: Json | null
          barbearia_id?: string
          cliente_id?: string
          comanda_origem_id?: string | null
          comanda_uso_id?: string | null
          criado_em?: string
          expira_em?: string | null
          id?: string
          na_hora?: boolean
          promocao_id?: string
          status?: string
          tipo?: string
          usado_em?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "promocao_premios_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "promocao_premios_barbearia_id_comanda_origem_id_fkey"
            columns: ["barbearia_id", "comanda_origem_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "promocao_premios_barbearia_id_comanda_uso_id_fkey"
            columns: ["barbearia_id", "comanda_uso_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "promocao_premios_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promocao_premios_barbearia_id_promocao_id_fkey"
            columns: ["barbearia_id", "promocao_id"]
            referencedRelation: "promocoes"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      promocao_progresso: {
        Row: {
          barbearia_id: string
          cliente_id: string
          contador: number
          criado_em: string
          id: string
          promocao_id: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          cliente_id: string
          contador?: number
          criado_em?: string
          id?: string
          promocao_id: string
        }
        Update: {
          barbearia_id?: string
          cliente_id?: string
          contador?: number
          criado_em?: string
          id?: string
          promocao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promocao_progresso_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "promocao_progresso_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promocao_progresso_barbearia_id_promocao_id_fkey"
            columns: ["barbearia_id", "promocao_id"]
            referencedRelation: "promocoes"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      promocao_progresso_eventos: {
        Row: {
          barbearia_id: string
          cliente_id: string
          comanda_id: string
          criado_em: string
          id: string
          promocao_id: string
          quantidade: number
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          cliente_id: string
          comanda_id: string
          criado_em?: string
          id?: string
          promocao_id: string
          quantidade: number
        }
        Update: {
          barbearia_id?: string
          cliente_id?: string
          comanda_id?: string
          criado_em?: string
          id?: string
          promocao_id?: string
          quantidade?: number
        }
        Relationships: [
          {
            foreignKeyName: "promocao_progresso_eventos_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "promocao_progresso_eventos_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "promocao_progresso_eventos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promocao_progresso_eventos_barbearia_id_promocao_id_fkey"
            columns: ["barbearia_id", "promocao_id"]
            referencedRelation: "promocoes"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      promocoes: {
        Row: {
          barbearia_id: string
          criado_em: string
          fim: string | null
          id: string
          inicio: string | null
          nome: string
          regra: NonNullable<Json>
          status: string
          texto_do_dono: string | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          criado_em?: string
          fim?: string | null
          id?: string
          inicio?: string | null
          nome: string
          regra: NonNullable<Json>
          status?: string
          texto_do_dono?: string | null
        }
        Update: {
          barbearia_id?: string
          criado_em?: string
          fim?: string | null
          id?: string
          inicio?: string | null
          nome?: string
          regra?: NonNullable<Json>
          status?: string
          texto_do_dono?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "promocoes_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      retorno_contatos: {
        Row: {
          barbearia_id: string
          cliente_id: string
          criado_em: string
          enviado_em: string | null
          fila_id: string | null
          id: string
          motivo: string
          resultado: string
          unidade_id: string | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          cliente_id: string
          criado_em?: string
          enviado_em?: string | null
          fila_id?: string | null
          id?: string
          motivo: string
          resultado?: string
          unidade_id?: string | null
        }
        Update: {
          barbearia_id?: string
          cliente_id?: string
          criado_em?: string
          enviado_em?: string | null
          fila_id?: string | null
          id?: string
          motivo?: string
          resultado?: string
          unidade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "retorno_contatos_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "retorno_contatos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retorno_contatos_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      rodizio: {
        Row: {
          barbearia_id: string
          barbeiro_id: string
          criado_em: string
          id: string
          posicao: number
          ultima_vez: string | null
          unidade_id: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          barbeiro_id: string
          criado_em?: string
          id?: string
          posicao: number
          ultima_vez?: string | null
          unidade_id: string
        }
        Update: {
          barbearia_id?: string
          barbeiro_id?: string
          criado_em?: string
          id?: string
          posicao?: number
          ultima_vez?: string | null
          unidade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rodizio_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "rodizio_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rodizio_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      servico_barbeiro: {
        Row: {
          barbearia_id: string
          barbeiro_id: string
          comissao_pct: number | null
          criado_em: string
          duracao_min: number | null
          faz: boolean
          id: string
          preco: number | null
          servico_id: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          barbeiro_id: string
          comissao_pct?: number | null
          criado_em?: string
          duracao_min?: number | null
          faz?: boolean
          id?: string
          preco?: number | null
          servico_id: string
        }
        Update: {
          barbearia_id?: string
          barbeiro_id?: string
          comissao_pct?: number | null
          criado_em?: string
          duracao_min?: number | null
          faz?: boolean
          id?: string
          preco?: number | null
          servico_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "servico_barbeiro_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "servico_barbeiro_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "servico_barbeiro_barbearia_id_servico_id_fkey"
            columns: ["barbearia_id", "servico_id"]
            referencedRelation: "servicos"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      servicos: {
        Row: {
          ativo: boolean
          barbearia_id: string
          categoria: string | null
          comissao_pct: number | null
          conta_no_ciclo: boolean
          criado_em: string
          duracao_min: number
          id: string
          nome: string
          ordem: number
          preco: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          barbearia_id: string
          categoria?: string | null
          comissao_pct?: number | null
          conta_no_ciclo?: boolean
          criado_em?: string
          duracao_min: number
          id?: string
          nome: string
          ordem?: number
          preco: number
          tipo?: string
        }
        Update: {
          ativo?: boolean
          barbearia_id?: string
          categoria?: string | null
          comissao_pct?: number | null
          conta_no_ciclo?: boolean
          criado_em?: string
          duracao_min?: number
          id?: string
          nome?: string
          ordem?: number
          preco?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "servicos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      tapa_furo_convites: {
        Row: {
          barbearia_id: string
          cliente_id: string
          criado_em: string
          desconto_pct: number
          enviado_em: string | null
          fila_id: string | null
          id: string
          onda: number
          pontuacao: number | null
          respondido_em: string | null
          resposta: string
          tapa_furo_id: string
          unidade_id: string | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          cliente_id: string
          criado_em?: string
          desconto_pct?: number
          enviado_em?: string | null
          fila_id?: string | null
          id?: string
          onda: number
          pontuacao?: number | null
          respondido_em?: string | null
          resposta?: string
          tapa_furo_id: string
          unidade_id?: string | null
        }
        Update: {
          barbearia_id?: string
          cliente_id?: string
          criado_em?: string
          desconto_pct?: number
          enviado_em?: string | null
          fila_id?: string | null
          id?: string
          onda?: number
          pontuacao?: number | null
          respondido_em?: string | null
          resposta?: string
          tapa_furo_id?: string
          unidade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tapa_furo_convites_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "tapa_furo_convites_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tapa_furo_convites_barbearia_id_tapa_furo_id_fkey"
            columns: ["barbearia_id", "tapa_furo_id"]
            referencedRelation: "tapa_furos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "tapa_furo_convites_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      tapa_furos: {
        Row: {
          agendamento_cancelado_id: string
          agendamento_novo_id: string | null
          barbearia_id: string
          barbeiro_id: string
          criado_em: string
          desconto_max_pct: number
          desconto_pct: number
          encerrado_em: string | null
          fim: string
          id: string
          inicio: string
          onda_atual: number
          proxima_onda_em: string | null
          status: string
          unidade_id: string | null
        }
        ComputedFields: never
        Insert: {
          agendamento_cancelado_id: string
          agendamento_novo_id?: string | null
          barbearia_id: string
          barbeiro_id: string
          criado_em?: string
          desconto_max_pct?: number
          desconto_pct?: number
          encerrado_em?: string | null
          fim: string
          id?: string
          inicio: string
          onda_atual?: number
          proxima_onda_em?: string | null
          status?: string
          unidade_id?: string | null
        }
        Update: {
          agendamento_cancelado_id?: string
          agendamento_novo_id?: string | null
          barbearia_id?: string
          barbeiro_id?: string
          criado_em?: string
          desconto_max_pct?: number
          desconto_pct?: number
          encerrado_em?: string | null
          fim?: string
          id?: string
          inicio?: string
          onda_atual?: number
          proxima_onda_em?: string | null
          status?: string
          unidade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tapa_furos_barbearia_id_agendamento_cancelado_id_fkey"
            columns: ["barbearia_id", "agendamento_cancelado_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "tapa_furos_barbearia_id_agendamento_novo_id_fkey"
            columns: ["barbearia_id", "agendamento_novo_id"]
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "tapa_furos_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "tapa_furos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tapa_furos_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      totens: {
        Row: {
          barbearia_id: string
          criado_em: string
          id: string
          nome: string
          revogado_em: string | null
          tipo: string
          token_hash: string
          ultimo_acesso: string | null
          unidade_id: string
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          criado_em?: string
          id?: string
          nome: string
          revogado_em?: string | null
          tipo?: string
          token_hash: string
          ultimo_acesso?: string | null
          unidade_id: string
        }
        Update: {
          barbearia_id?: string
          criado_em?: string
          id?: string
          nome?: string
          revogado_em?: string | null
          tipo?: string
          token_hash?: string
          ultimo_acesso?: string | null
          unidade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "totens_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "totens_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
      }
      unidades: {
        Row: {
          barbearia_id: string
          criado_em: string
          endereco: string | null
          horario_funcionamento: Json | null
          id: string
          nome: string
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          criado_em?: string
          endereco?: string | null
          horario_funcionamento?: Json | null
          id?: string
          nome: string
          telefone?: string | null
        }
        Update: {
          barbearia_id?: string
          criado_em?: string
          endereco?: string | null
          horario_funcionamento?: Json | null
          id?: string
          nome?: string
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unidades_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      vales: {
        Row: {
          barbearia_id: string
          barbeiro_id: string
          criado_em: string
          data: string
          fechamento_id: string | null
          id: string
          motivo: string | null
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          barbeiro_id: string
          criado_em?: string
          data: string
          fechamento_id?: string | null
          id?: string
          motivo?: string | null
          status?: string
          valor: number
        }
        Update: {
          barbearia_id?: string
          barbeiro_id?: string
          criado_em?: string
          data?: string
          fechamento_id?: string | null
          id?: string
          motivo?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "vales_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "vales_barbearia_id_fechamento_id_fkey"
            columns: ["barbearia_id", "fechamento_id"]
            referencedRelation: "fechamentos_comissao"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "vales_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
      vales_presente: {
        Row: {
          barbearia_id: string
          bonus: number
          codigo: string
          comprador: string | null
          criado_em: string
          expira_em: string | null
          id: string
          presenteado: string | null
          saldo: number
          status: string
          validade_dias: number
          valor: number
        }
        ComputedFields: never
        Insert: {
          barbearia_id: string
          bonus?: number
          codigo: string
          comprador?: string | null
          criado_em?: string
          expira_em?: string | null
          id?: string
          presenteado?: string | null
          saldo?: number
          status?: string
          validade_dias?: number
          valor: number
        }
        Update: {
          barbearia_id?: string
          bonus?: number
          codigo?: string
          comprador?: string | null
          criado_em?: string
          expira_em?: string | null
          id?: string
          presenteado?: string | null
          saldo?: number
          status?: string
          validade_dias?: number
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "vales_presente_barbearia_id_fkey"
            columns: ["barbearia_id"]
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      abrir_caixa: {
        Args: { p_unidade: string; p_valor_inicial?: number }
        Returns: string
      }
      abrir_comanda: {
        Args: { p_barbeiro?: string; p_cliente?: string; p_unidade: string }
        Returns: string
      }
      abrir_tapa_furo: { Args: { p_agendamento: string }; Returns: string }
      aceitar_convite: { Args: { p_token: string }; Returns: string }
      adicionar_item: {
        Args: {
          p_barbeiro?: string
          p_comanda: string
          p_desconto?: number
          p_id?: string
          p_qtd?: number
          p_ref: string
          p_tipo: string
        }
        Returns: string
      }
      agenda_cancelar: {
        Args: { p_agendamento: string; p_motivo: string; p_por: string }
        Returns: undefined
      }
      agenda_confirmar: { Args: { p_agendamento: string }; Returns: undefined }
      agenda_criar: {
        Args: {
          p_barbearia: string
          p_barbeiro: string
          p_barbeiro_escolhido: boolean
          p_cliente: string
          p_inicio: string
          p_origem: string
          p_servicos: string[]
          p_unidade: string
        }
        Returns: string
      }
      agenda_horarios_livres: {
        Args: {
          p_barbearia: string
          p_barbeiro: string
          p_dia: string
          p_servicos: string[]
          p_unidade: string
        }
        Returns: {
          barbeiro_id: string
          inicio: string
        }[]
      }
      agenda_publica: { Args: { p_slug: string }; Returns: Json }
      agenda_remarcar: {
        Args: { p_agendamento: string; p_barbeiro: string; p_inicio: string }
        Returns: string
      }
      ajustar_comanda: {
        Args: {
          p_comanda: string
          p_desconto?: number
          p_desconto_pct?: number
          p_gorjeta?: number
        }
        Returns: undefined
      }
      alterar_assinatura: {
        Args: { p_assinatura: string; p_status: string }
        Returns: undefined
      }
      alterar_papel_membro: {
        Args: { p_barbeiro?: string; p_membro: string; p_papel: string }
        Returns: undefined
      }
      apagar_barbearia_exemplo: {
        Args: { p_barbearia: string }
        Returns: boolean
      }
      aplicar_promocao: {
        Args: { p_comanda: string; p_promocao: string }
        Returns: number
      }
      apurar_pote_clube: {
        Args: { p_barbearia: string; p_mes: string }
        Returns: number
      }
      assumir_conversa: { Args: { p_conversa: string }; Returns: undefined }
      ativar_promocao: { Args: { p_promocao: string }; Returns: string }
      atualizar_saldo_cashback: {
        Args: { p_cliente: string }
        Returns: undefined
      }
      agendamento_usar_premio: {
        Args: { p_agendamento: string; p_premio: string | null }
        Returns: Json
      }
      autenticar_totem: { Args: { p_token: string }; Returns: Json }
      prever_preco: {
        Args: {
          p_barbearia: string
          p_barbeiro: string | null
          p_cliente: string | null
          p_inicio: string
          p_novo?: boolean
          p_premio?: string | null
          p_servicos: string[]
          p_unidade: string
        }
        Returns: Json
      }
      promo_automatica: { Args: { p_comanda: string }; Returns: boolean }
      avaliar_promocoes_comanda: { Args: { p_comanda: string }; Returns: Json }
      beneficios_do_cliente: { Args: { p_cliente: string }; Returns: Json }
      cabe_na_jornada: {
        Args: {
          p_barbeiro: string
          p_fim: string
          p_inicio: string
          p_unidade: string
        }
        Returns: boolean
      }
      calcular_acerto: {
        Args: { p_barbeiro: string; p_fim: string; p_inicio: string }
        Returns: Json
      }
      calcular_ciclo_cliente: {
        Args: { p_cliente: string }
        Returns: undefined
      }
      calcular_indicadores: {
        Args: { p_barbearia: string; p_data?: string; p_janela?: number }
        Returns: Json
      }
      cancelar_agendamento: {
        Args: { p_agendamento: string; p_motivo?: string }
        Returns: undefined
      }
      cancelar_comanda: { Args: { p_comanda: string }; Returns: undefined }
      cancelar_despesa: {
        Args: { p_despesa: string; p_encerrar?: boolean }
        Returns: undefined
      }
      cancelar_serie: {
        Args: { p_agendamento: string; p_motivo?: string }
        Returns: Json
      }
      candidatos_tapa_furo: {
        Args: { p_tapa_furo: string }
        Returns: {
          cliente_id: string
          nome: string
          pontuacao: number
          telefone: string
        }[]
      }
      chamar_proximo: {
        Args: { p_barbeiro?: string; p_unidade: string }
        Returns: Json
      }
      classificar_conversa: {
        Args: { p_classe: string; p_conversa: string }
        Returns: undefined
      }
      coleta_preco: { Args: { p_barbearia: string }; Returns: Json }
      comanda_fechar_interna: {
        Args: { p_comanda_id: string; p_pagamentos: Json }
        Returns: Json
      }
      comparar_preco: {
        Args: { p_barbearia: string; p_servico?: string; p_vizinhas?: string[] }
        Returns: Json
      }
      concluir_atendimento: {
        Args: { p_agendamento: string }
        Returns: undefined
      }
      conferir_desconto: { Args: { p_comanda: string }; Returns: undefined }
      conferir_limite_vale: {
        Args: { p_barbearia: string; p_barbeiro: string; p_valor: number }
        Returns: undefined
      }
      conferir_servicos: {
        Args: { p_barbearia: string; p_servicos: string[] }
        Returns: undefined
      }
      config_ligado: {
        Args: { p_barbearia: string; p_chave: string; p_padrao: boolean }
        Returns: boolean
      }
      config_numero: {
        Args: { p_barbearia: string; p_chave: string; p_padrao: number }
        Returns: number
      }
      config_texto: {
        Args: { p_barbearia: string; p_chave: string; p_padrao: string }
        Returns: string
      }
      confirmar_agendamento: {
        Args: { p_agendamento: string }
        Returns: undefined
      }
      confirmar_pagamento: {
        Args: { p_cobranca: string; p_valor: number }
        Returns: Json
      }
      contar_estoque: {
        Args: { p_contado: number; p_produto: string }
        Returns: string
      }
      contato_bloqueado: {
        Args: { p_barbearia: string; p_telefone: string }
        Returns: string
      }
      conversa_da_equipe: {
        Args: { p_conversa: string }
        Returns: {
          aguardando_humano: boolean
          barbearia_id: string
          classificacao: string
          cliente_id: string | null
          conexao_id: string
          contato_pessoal: boolean
          criado_em: string
          ia_pausada_ate: string | null
          id: string
          nome_contato: string | null
          pausa_mensagem_id: string | null
          telefone: string
          ultima_mensagem_em: string | null
          unidade_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "conversas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      conversas_da_tela: {
        Args: { p_barbearia: string }
        Returns: {
          aguardando: boolean
          barbeiro_do_numero: string
          classificacao: string
          cliente_id: string
          contato_pessoal: boolean
          id: string
          modo_ia: string
          nome: string
          pausada_ate: string
          telefone: string
          ultima_autor: string
          ultima_em: string
          ultima_texto: string
        }[]
      }
      convite_valido: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["convites"]["Row"],
            Database["public"]["Tables"]["convites"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      cota_parte: {
        Args: { p_barbearia: string; p_fim: string; p_inicio: string }
        Returns: Json
      }
      criar_agendamento: {
        Args: {
          p_barbeiro: string
          p_barbeiro_escolhido?: boolean
          p_cliente: string
          p_inicio: string
          p_origem?: string
          p_servicos: string[]
          p_unidade: string
        }
        Returns: string
      }
      criar_aparelho: {
        Args: {
          p_id?: string
          p_nome: string
          p_tipo: string
          p_unidade: string
        }
        Returns: Json
      }
      criar_assinatura: {
        Args: { p_cliente: string; p_plano: string }
        Returns: string
      }
      criar_barbearia: {
        Args: {
          p_bairro?: string
          p_cidade?: string
          p_dono_atende?: boolean
          p_id?: string
          p_nome: string
          p_nome_dono?: string
          p_uf?: string
        }
        Returns: string
      }
      criar_barbearia_exemplo: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      criar_cobranca: {
        Args: {
          p_barbearia: string
          p_cliente?: string
          p_id?: string
          p_ref: string
          p_tipo: string
          p_valor?: number
        }
        Returns: string
      }
      criar_convite: {
        Args: {
          p_barbearia: string
          p_barbeiro?: string
          p_dias?: number
          p_papel: string
        }
        Returns: string
      }
      criar_promocao: {
        Args: {
          p_barbearia: string
          p_id?: string
          p_nome: string
          p_regra: Json
          p_texto?: string
        }
        Returns: string
      }
      criar_serie_agendamentos: {
        Args: {
          p_barbeiro: string
          p_cliente: string
          p_id: string
          p_inicio: string
          p_semanas: number
          p_servicos: string[]
          p_unidade: string
          p_vezes: number
        }
        Returns: Json
      }
      criar_totem: {
        Args: { p_id?: string; p_nome: string; p_unidade: string }
        Returns: Json
      }
      criar_vale_presente: {
        Args: {
          p_barbearia: string
          p_comprador?: string
          p_id?: string
          p_presenteado?: string
          p_validade_dias?: number
          p_valor: number
        }
        Returns: Json
      }
      devolver_conversa: { Args: { p_conversa: string }; Returns: undefined }
      dinheiro_recuperado_mes: {
        Args: { p_barbearia: string }
        Returns: {
          confirmado: number
          estimado: number
          origem: string
          qtd_confirmado: number
          qtd_estimado: number
        }[]
      }
      duracao_servicos: {
        Args: { p_barbearia: string; p_barbeiro: string; p_servicos: string[] }
        Returns: number
      }
      editar_promocao: {
        Args: { p_nome: string; p_promocao: string; p_regra: Json }
        Returns: undefined
      }
      eh_gestor: { Args: { barbearia_id: string }; Returns: boolean }
      eh_membro: { Args: { barbearia_id: string }; Returns: boolean }
      eh_servidor: { Args: Record<PropertyKey, never>; Returns: boolean }
      encerrar_fila: {
        Args: { p_fila: string; p_status: string }
        Returns: undefined
      }
      jeito_esquecer: { Args: { p_conexao: string }; Returns: undefined }
      leitura_cancelar: { Args: { p_leitura: string }; Returns: undefined }
      leitura_decidir: {
        Args: { p_aplicar: boolean; p_leitura: string }
        Returns: undefined
      }
      leitura_pedir: { Args: { p_conexao: string }; Returns: string }
      oportunidade_dispensar: { Args: { p_id: string }; Returns: undefined }
      oportunidade_enviar: {
        Args: { p_id: string; p_texto: string }
        Returns: Json
      }
      encerrar_promocao: { Args: { p_promocao: string }; Returns: string }
      enfileirar_lembretes: { Args: { p_agora?: string }; Returns: number }
      enfileirar_mensagem: {
        Args: {
          p_agendamento?: string
          p_agendar_para?: string
          p_barbearia: string
          p_chave?: string
          p_cliente?: string
          p_conexao: string
          p_expira_em?: string
          p_motivo: string
          p_telefone: string
          p_texto: string
        }
        Returns: Json
      }
      enfileirar_pos_corte: { Args: { p_agora?: string }; Returns: number }
      enfileirar_resumos: { Args: { p_agora?: string }; Returns: number }
      enfileirar_retornos: { Args: { p_agora?: string }; Returns: number }
      entrar_na_fila: {
        Args: {
          p_barbeiro?: string
          p_id?: string
          p_nome: string
          p_origem?: string
          p_servico: string
          p_telefone: string
          p_unidade: string
        }
        Returns: string
      }
      escolher_conexao: {
        Args: { p_barbearia: string; p_barbeiro: string; p_unidade: string }
        Returns: string
      }
      estado_ciclo: {
        Args: { p_ciclo: number; p_hoje: string; p_proxima: string }
        Returns: string
      }
      exigir_dono_do_registro: {
        Args: { p_barbearia: string; p_barbeiro: string; p_papel: string }
        Returns: undefined
      }
      exigir_equipe_ou_servidor: {
        Args: { p_barbearia: string; p_papeis: string[] }
        Returns: undefined
      }
      exigir_papel: {
        Args: { p_barbearia: string; p_papeis: string[] }
        Returns: string
      }
      extrato_barbeiro: {
        Args: {
          p_barbearia: string
          p_barbeiro?: string
          p_fim: string
          p_inicio: string
        }
        Returns: Json
      }
      extrato_cashback: {
        Args: { p_cliente: string }
        Returns: {
          comanda_id: string
          data: string
          expira_em: string
          tipo: string
          valor: number
        }[]
      }
      fechar_caixa: {
        Args: { p_caixa: string; p_valor_contado: number }
        Returns: Json
      }
      fechar_comanda: {
        Args: { p_comanda_id: string; p_pagamentos: Json }
        Returns: Json
      }
      fechar_comissao: {
        Args: {
          p_barbeiro: string
          p_fim: string
          p_id?: string
          p_inicio: string
        }
        Returns: string
      }
      fila_chamar: {
        Args: { p_agora: string; p_barbeiro: string; p_unidade: string }
        Returns: Json
      }
      fila_inserir: {
        Args: {
          p_barbeiro: string
          p_id: string
          p_nome: string
          p_origem: string
          p_servico: string
          p_telefone: string
          p_unidade: string
        }
        Returns: string
      }
      fila_prever: {
        Args: { p_agora: string; p_unidade: string }
        Returns: {
          barbeiro_id: string
          espera_min: number
          fila_id: string
          posicao: number
        }[]
      }
      fixos_do_periodo: {
        Args: { p_barbeiro: string; p_fim: string; p_inicio: string }
        Returns: Record<string, unknown>
      }
      fora_do_silencio: {
        Args: { p_barbearia: string; p_quando: string }
        Returns: string
      }
      gerar_despesas_recorrentes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      gerar_recorrentes: {
        Args: { p_ate: string; p_barbearia: string }
        Returns: number
      }
      gravar_jornada: {
        Args: { p_barbeiro: string; p_dias: Json; p_unidade: string }
        Returns: undefined
      }
      gravar_regras_tapa_furo: {
        Args: {
          p_barbearia: string
          p_desconto_max: number
          p_ligado: boolean
          p_sozinha: boolean
        }
        Returns: undefined
      }
      hash_convite: { Args: { p_token: string }; Returns: string }
      hoje_na_barbearia: { Args: { p_barbearia: string }; Returns: string }
      horarios_livres: {
        Args: {
          p_barbeiro: string
          p_dia: string
          p_servicos: string[]
          p_unidade: string
        }
        Returns: {
          barbeiro_id: string
          inicio: string
        }[]
      }
      iniciar_atendimento: { Args: { p_agendamento: string }; Returns: string }
      itens_vendidos: {
        Args: { p_ate: string; p_barbearia: string; p_de: string }
        Returns: {
          atendido_em: string
          barbeiro_id: string
          coberto: number
          comanda_id: string
          fechada_em: string
          item_id: string
          nome: string
          qtd: number
          ref_id: string
          tipo: string
          venda: number
        }[]
      }
      lancar_despesa: {
        Args: {
          p_barbearia: string
          p_categoria: string
          p_data?: string
          p_descricao?: string
          p_id?: string
          p_recorrente?: boolean
          p_unidade?: string
          p_valor: number
        }
        Returns: string
      }
      lancar_vale: {
        Args: {
          p_barbeiro: string
          p_data?: string
          p_id?: string
          p_motivo?: string
          p_valor: number
        }
        Returns: string
      }
      liberar_sinais_vencidos: { Args: { p_agora?: string }; Returns: string[] }
      ligar_ranking: {
        Args: { p_barbearia: string; p_ligado: boolean }
        Returns: boolean
      }
      marcar_contato_pessoal: {
        Args: { p_conversa: string; p_pessoal: boolean }
        Returns: undefined
      }
      marcar_enviado: {
        Args: { p_id: string; p_wa_id?: string }
        Returns: undefined
      }
      marcar_falha: { Args: { p_erro?: string; p_id: string }; Returns: string }
      marcar_falta: { Args: { p_agendamento: string }; Returns: undefined }
      mentor_exigir: { Args: { p_barbearia: string }; Returns: undefined }
      mentor_pontos: {
        Args: { p_alvo: number; p_piso: number; p_valor: number }
        Returns: number
      }
      mentor_preco_servico: {
        Args: { p_barbearia: string; p_tipo: string }
        Returns: number
      }
      meu_barbeiro_id: { Args: { barbearia_id: string }; Returns: string }
      meu_dia: { Args: { p_barbearia: string; p_dia?: string }; Returns: Json }
      minhas_barbearias: {
        Args: Record<PropertyKey, never>
        Returns: {
          barbearia_id: string
          barbeiro_id: string
          nome: string
          papel: string
          status: string
          teste_ate: string
        }[]
      }
      missao_semana: {
        Args: { p_barbearia: string; p_data?: string }
        Returns: Json
      }
      movimentar_estoque: {
        Args: {
          p_custo?: number
          p_id?: string
          p_motivo?: string
          p_produto: string
          p_qtd: number
          p_tipo: string
        }
        Returns: string
      }
      movimento_caixa: {
        Args: {
          p_caixa: string
          p_id?: string
          p_motivo?: string
          p_tipo: string
          p_valor: number
        }
        Returns: string
      }
      na_hora_de_voltar: {
        Args: { p_barbearia: string }
        Returns: {
          ciclo_dias: number
          ciclo_nivel: string
          cliente_id: string
          dias_atraso: number
          estado: string
          nome: string
          proxima: string
        }[]
      }
      normalizar_telefone: { Args: { telefone: string }; Returns: string }
      pagar_despesa: { Args: { p_despesa: string }; Returns: undefined }
      papel_atual: { Args: { barbearia_id: string }; Returns: string }
      passar_vez: {
        Args: { p_barbeiro: string; p_unidade: string }
        Returns: undefined
      }
      pausar_promocao: { Args: { p_promocao: string }; Returns: string }
      pegar_agendamento: {
        Args: { p_agendamento: string }
        Returns: {
          barbearia_id: string
          barbeiro_escolhido: boolean
          barbeiro_id: string
          cancelado_em: string | null
          cancelado_por: string | null
          chegou_em: string | null
          cliente_id: string | null
          comanda_id: string | null
          criado_em: string
          fim: string
          google_event_id: string | null
          id: string
          inicio: string
          marcado_em: string | null
          motivo_cancelamento: string | null
          origem: string
          serie_id: string | null
          sinal_expira_em: string | null
          sinal_pago: number
          status: string
          unidade_id: string
          valor_previsto: number
        }
        SetofOptions: {
          from: "*"
          to: "agendamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pegar_comanda: {
        Args: { p_comanda: string }
        Returns: {
          agendamento_id: string | null
          barbearia_id: string
          barbeiro_id: string | null
          caixa_id: string | null
          cliente_id: string | null
          cliente_ultimo_anterior: string | null
          criado_em: string
          desconto: number
          desconto_pct: number | null
          fechada_em: string | null
          gorjeta: number
          id: string
          numero: number
          primeira_fechada_em: string | null
          status: string
          subtotal: number
          total: number
          unidade_id: string
        }
        SetofOptions: {
          from: "*"
          to: "comandas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pegar_lote_envio: {
        Args: { p_limite?: number }
        Returns: {
          barbearia_id: string
          conexao_id: string
          id: string
          instancia: string
          motivo: string
          telefone: string
          tentativas: number
          texto: string
        }[]
      }
      previa_comissao: {
        Args: { p_barbeiro: string; p_fim: string; p_inicio: string }
        Returns: Json
      }
      previsao_fila: {
        Args: { p_unidade: string }
        Returns: {
          barbeiro_id: string
          espera_min: number
          fila_id: string
          posicao: number
        }[]
      }
      processar_tapa_furos: { Args: { p_agora?: string }; Returns: number }
      progresso_metas: {
        Args: { p_barbearia: string; p_dia?: string }
        Returns: {
          alvo: number
          atingida: boolean
          atual: number
          barbeiro_id: string
          falta: number
          fim: string
          inicio: string
          meta_id: string
          premio: number
          tipo: string
        }[]
      }
      promo_ao_fechar: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["comandas"]["Row"],
            Database["public"]["Tables"]["comandas"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      promo_ao_reabrir: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["comandas"]["Row"],
            Database["public"]["Tables"]["comandas"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      promo_atualizar_progresso: {
        Args: { p_cliente: string; p_promocao: string }
        Returns: number
      }
      promo_calcular_desconto: {
        Args: { p_comanda: string; p_regra: Json }
        Returns: Json
      }
      promo_desfazer_uso: { Args: { p_premio: string }; Returns: undefined }
      promo_e_numero: {
        Args: { j: Json; p_inteiro?: boolean; p_min: number }
        Returns: boolean
      }
      promo_entregar: {
        Args: { p_cliente: string; p_comanda: string; p_promocao: string }
        Returns: boolean
      }
      promo_estimar: {
        Args: { p_comanda: string; p_regra: Json }
        Returns: number
      }
      promo_exigir_regra: {
        Args: { p_barbearia: string; p_regra: Json }
        Returns: undefined
      }
      promo_gravar_desconto: {
        Args: { p_aplicacao: Json; p_comanda: string; p_promocao: string }
        Returns: undefined
      }
      promo_hoje: { Args: { p_barbearia: string }; Returns: string }
      promo_lista_ok: { Args: { j: Json; p_padrao: string }; Returns: boolean }
      promo_mudar_status: {
        Args: { p_novo: string; p_promocao: string }
        Returns: string
      }
      promo_qualifica: {
        Args: { p_comanda: string; p_formas?: string[]; p_regra: Json }
        Returns: boolean
      }
      promo_quando: { Args: { p_regra: Json }; Returns: string }
      promo_quantidade: {
        Args: { p_comanda: string; p_regra: Json }
        Returns: number
      }
      promo_retirar_conflitos: {
        Args: { p_comanda: string; p_promocao: string }
        Returns: number
      }
      promo_soma: { Args: { p_aplicacao: Json }; Returns: number }
      promo_ver_comanda: {
        Args: { p_comanda: string }
        Returns: {
          agendamento_id: string | null
          barbearia_id: string
          barbeiro_id: string | null
          caixa_id: string | null
          cliente_id: string | null
          cliente_ultimo_anterior: string | null
          criado_em: string
          desconto: number
          desconto_pct: number | null
          fechada_em: string | null
          gorjeta: number
          id: string
          numero: number
          primeira_fechada_em: string | null
          status: string
          subtotal: number
          total: number
          unidade_id: string
        }
        SetofOptions: {
          from: "*"
          to: "comandas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      promocoes_resumo: { Args: { p_barbearia: string }; Returns: Json }
      promocoes_rotina: { Args: { p_barbearia: string }; Returns: Json }
      proxima_onda_tapa_furo: {
        Args: { p_agora?: string; p_tapa_furo: string; p_textos?: Json }
        Returns: Json
      }
      proximo_livre: {
        Args: {
          p_barbeiro: string
          p_desde: string
          p_dur: number
          p_unidade: string
        }
        Returns: string
      }
      proximo_numero_comanda: { Args: { p_barbearia: string }; Returns: number }
      ranking_equipe: {
        Args: { p_barbearia: string; p_fim?: string; p_inicio?: string }
        Returns: Json
      }
      reabrir_comanda: {
        Args: { p_comanda_id: string; p_motivo?: string }
        Returns: Json
      }
      reais_texto: { Args: { p: number }; Returns: string }
      recalcular_ciclos: { Args: Record<PropertyKey, never>; Returns: number }
      recalcular_comanda: { Args: { p_comanda: string }; Returns: undefined }
      receber_no_balcao: {
        Args: {
          p_cobranca: string
          p_forma: string
          p_unidade: string
          p_valor: number
        }
        Returns: Json
      }
      recibo_acerto: { Args: { p_fechamento: string }; Returns: Json }
      recusar_tapa_furo: {
        Args: { p_barbearia: string; p_cliente: string; p_tapa_furo: string }
        Returns: undefined
      }
      registrar_cobranca_provedor: {
        Args: {
          p_cobranca: string
          p_link?: string
          p_pix?: string
          p_provedor: string
          p_provedor_id: string
        }
        Returns: undefined
      }
      registrar_evento_webhook: {
        Args: {
          p_barbearia: string
          p_corpo?: Json
          p_evento_id: string
          p_origem: string
        }
        Returns: boolean
      }
      registrar_falha_cobranca: {
        Args: { p_cobranca: string }
        Returns: string
      }
      registrar_indicacao: {
        Args: { p_codigo?: string; p_indicado: string; p_indicador?: string }
        Returns: string
      }
      registrar_mensagem: {
        Args: {
          p_autor: string
          p_barbearia: string
          p_conexao: string
          p_direcao: string
          p_midia_url?: string
          p_nome_contato?: string
          p_telefone: string
          p_texto?: string
          p_tipo?: string
          p_wa_id?: string
        }
        Returns: Json
      }
      registrar_peca_pedida: {
        Args: { p_barbearia: string; p_peca?: string; p_texto: string }
        Returns: string
      }
      registrar_pesquisa: {
        Args: {
          p_barbearia: string
          p_cliente: string
          p_comentario?: string
          p_nota: number
        }
        Returns: Json
      }
      registrar_uso_ia: {
        Args: {
          p_barbearia: string
          p_custo: number
          p_entrada: number
          p_saida: number
          p_tipo: string
        }
        Returns: undefined
      }
      relatorio_dono: {
        Args: { p_barbearia: string; p_fim: string; p_inicio: string }
        Returns: Json
      }
      relatorio_vendas: {
        Args: { p_barbearia: string; p_fim: string; p_inicio: string }
        Returns: Json
      }
      remarcar_agendamento: {
        Args: { p_agendamento: string; p_barbeiro?: string; p_inicio: string }
        Returns: string
      }
      remover_item: { Args: { p_item: string }; Returns: undefined }
      reservar_tapa_furo: {
        Args: { p_barbearia: string; p_cliente: string; p_tapa_furo: string }
        Returns: Json
      }
      resolver_sinal: {
        Args: { p_agendamento: string; p_devolver?: boolean }
        Returns: Json
      }
      responder_conversa: {
        Args: { p_chave: string; p_conversa: string; p_texto: string }
        Returns: Json
      }
      responder_tapa_furo: {
        Args: { p_resposta: string; p_tapa_furo: string }
        Returns: string
      }
      responder_vale: {
        Args: { p_aprovar: boolean; p_vale: string }
        Returns: undefined
      }
      respostas_na_fila: {
        Args: { p_conversa: string }
        Returns: {
          agendar_para: string
          criado_em: string
          id: string
          status: string
          texto: string
        }[]
      }
      resultado_do_periodo: {
        Args: { p_barbearia: string; p_fim: string; p_inicio: string }
        Returns: Json
      }
      resumo_vagos: {
        Args: { p_barbearia: string; p_dia: string }
        Returns: string
      }
      retirar_promocao: {
        Args: { p_comanda: string; p_promocao: string }
        Returns: undefined
      }
      revogar_convite: { Args: { p_convite: string }; Returns: undefined }
      revogar_totem: { Args: { p_totem: string }; Returns: undefined }
      rodizio_para_o_fim: {
        Args: { p_atendeu: boolean; p_barbeiro: string; p_unidade: string }
        Returns: undefined
      }
      saldo_cashback: { Args: { p_cliente: string }; Returns: number }
      salvar_avisos_dono: {
        Args: {
          p_barbearia: string
          p_diario: boolean
          p_mentor: boolean
          p_telefone: string
        }
        Returns: undefined
      }
      salvar_link_google: {
        Args: { p_barbearia: string; p_link: string }
        Returns: undefined
      }
      servico_padrao: { Args: { p_nome: string }; Returns: string }
      servicos_habituais: { Args: { p_cliente: string }; Returns: string[] }
      simular_promocao: {
        Args: { p_barbearia: string; p_dias?: number; p_regra: Json }
        Returns: Json
      }
      sinal_devido: { Args: { p_agendamento: string }; Returns: number }
      sincronizar_rodizio: { Args: { p_unidade: string }; Returns: undefined }
      srv_andamento_coleta: {
        Args: {
          p_buscas: number
          p_encontradas: number
          p_etapa: string
          p_id: string
          p_paginas: number
        }
        Returns: boolean
      }
      srv_cancelar_agendamento: {
        Args: {
          p_agendamento: string
          p_barbearia: string
          p_cliente: string
          p_motivo?: string
        }
        Returns: undefined
      }
      srv_concluir_coleta: {
        Args: {
          p_id: string
          p_itens: Json
          p_mensagem?: string
          p_vizinhas?: string[]
        }
        Returns: number
      }
      srv_conferir_unidade: {
        Args: { p_barbearia: string; p_unidade: string }
        Returns: undefined
      }
      srv_confirmar_agendamento: {
        Args: { p_agendamento: string; p_barbearia: string; p_cliente: string }
        Returns: undefined
      }
      srv_criar_agendamento: {
        Args: {
          p_barbearia: string
          p_barbeiro: string
          p_barbeiro_escolhido?: boolean
          p_cliente: string
          p_inicio: string
          p_origem?: string
          p_servicos: string[]
          p_unidade: string
        }
        Returns: string
      }
      srv_criar_cliente: {
        Args: { p_barbearia: string; p_nome: string; p_telefone: string }
        Returns: string
      }
      srv_falhar_coleta: {
        Args: { p_id: string; p_mensagem: string }
        Returns: undefined
      }
      srv_horarios_livres: {
        Args: {
          p_barbearia: string
          p_barbeiro: string
          p_dia: string
          p_servicos: string[]
          p_unidade: string
        }
        Returns: {
          barbeiro_id: string
          inicio: string
        }[]
      }
      srv_iniciar_coleta_preco: {
        Args: { p_barbearia: string; p_pode_buscar?: boolean }
        Returns: Json
      }
      srv_link_agendar: {
        Args: {
          p_barbearia: string
          p_barbeiro: string
          p_codigo_hash: string
          p_inicio: string
          p_nome: string
          p_servicos: string[]
          p_telefone: string
          p_unidade: string
        }
        Returns: Json
      }
      srv_link_cancelar: {
        Args: { p_barbearia: string; p_codigo_hash: string }
        Returns: Json
      }
      srv_link_consultar: {
        Args: { p_barbearia: string; p_codigo_hash: string }
        Returns: Json
      }
      srv_link_exige_codigo: { Args: { p_barbearia: string }; Returns: boolean }
      srv_link_marcar: {
        Args: {
          p_barbearia: string
          p_barbeiro: string
          p_codigo_hash: string
          p_inicio: string
          p_nome: string
          p_servicos: string[]
          p_sessao_hash?: string
          p_telefone: string
          p_unidade: string
        }
        Returns: Json
      }
      srv_link_tentar: {
        Args: {
          p_acao: string
          p_barbearia: string
          p_ip_hash: string
          p_tel_hash?: string
        }
        Returns: boolean
      }
      srv_meu_agendamento: {
        Args: { p_agendamento: string; p_barbearia: string; p_telefone: string }
        Returns: {
          barbearia_id: string
          barbeiro_escolhido: boolean
          barbeiro_id: string
          cancelado_em: string | null
          cancelado_por: string | null
          chegou_em: string | null
          cliente_id: string | null
          comanda_id: string | null
          criado_em: string
          fim: string
          google_event_id: string | null
          id: string
          inicio: string
          marcado_em: string | null
          motivo_cancelamento: string | null
          origem: string
          serie_id: string | null
          sinal_expira_em: string | null
          sinal_pago: number
          status: string
          unidade_id: string
          valor_previsto: number
        }
        SetofOptions: {
          from: "*"
          to: "agendamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      srv_meu_cancelar: {
        Args: {
          p_agendamento: string
          p_barbearia: string
          p_sessao_hash: string
        }
        Returns: Json
      }
      srv_meu_livres: {
        Args: {
          p_agendamento: string
          p_barbearia: string
          p_dia: string
          p_sessao_hash: string
        }
        Returns: Json
      }
      srv_meu_remarcar: {
        Args: {
          p_agendamento: string
          p_barbearia: string
          p_inicio: string
          p_sessao_hash: string
        }
        Returns: Json
      }
      srv_meus_horarios: {
        Args: { p_barbearia: string; p_sessao_hash: string }
        Returns: Json
      }
      srv_otp_confirmar: {
        Args: {
          p_barbearia: string
          p_codigo_hash: string
          p_sessao_hash: string
          p_tel_hash: string
          p_telefone: string
        }
        Returns: Json
      }
      srv_otp_enviado: {
        Args: {
          p_barbearia: string
          p_conexao: string
          p_telefone: string
          p_wa_id: string
        }
        Returns: undefined
      }
      srv_otp_falhou: {
        Args: { p_barbearia: string; p_tel_hash: string }
        Returns: undefined
      }
      srv_otp_pedir: {
        Args: {
          p_barbearia: string
          p_codigo_hash: string
          p_ip_hash: string
          p_tel_hash: string
        }
        Returns: Json
      }
      srv_pegar_agendamento: {
        Args: { p_agendamento: string; p_barbearia: string; p_cliente: string }
        Returns: {
          barbearia_id: string
          barbeiro_escolhido: boolean
          barbeiro_id: string
          cancelado_em: string | null
          cancelado_por: string | null
          chegou_em: string | null
          cliente_id: string | null
          comanda_id: string | null
          criado_em: string
          fim: string
          google_event_id: string | null
          id: string
          inicio: string
          marcado_em: string | null
          motivo_cancelamento: string | null
          origem: string
          serie_id: string | null
          sinal_expira_em: string | null
          sinal_pago: number
          status: string
          unidade_id: string
          valor_previsto: number
        }
        SetofOptions: {
          from: "*"
          to: "agendamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      srv_remarcar_agendamento: {
        Args: {
          p_agendamento: string
          p_barbearia: string
          p_barbeiro?: string
          p_cliente: string
          p_inicio: string
        }
        Returns: string
      }
      srv_sessao_telefone: {
        Args: { p_barbearia: string; p_sessao_hash: string }
        Returns: string
      }
      srv_totem_dados: { Args: { p_token: string }; Returns: Json }
      srv_tv_painel: { Args: { p_token: string }; Returns: Json }
      tapa_furo_criar: { Args: { p_agendamento: string }; Returns: string }
      tapa_furo_encerrar: {
        Args: { p_status: string; p_tapa_furo: string }
        Returns: undefined
      }
      telefone_de_resumo: {
        Args: { p_barbearia: string; p_telefone: string }
        Returns: boolean
      }
      tenho_item_na_comanda: { Args: { p_comanda: string }; Returns: boolean }
      texto_busca: { Args: { texto: string }; Returns: string }
      texto_resumo_dia: {
        Args: { p_barbearia: string; p_dia: string }
        Returns: string
      }
      texto_resumo_mentor: {
        Args: { p_barbearia: string; p_dia: string }
        Returns: string
      }
      totem_checkin: {
        Args: { p_telefone: string; p_token: string }
        Returns: Json
      }
      totem_entrar_fila: {
        Args: {
          p_barbeiro?: string
          p_nome: string
          p_servico: string
          p_telefone: string
          p_token: string
        }
        Returns: Json
      }
      turno: { Args: { p_hora: string }; Returns: string }
      usar_premio: {
        Args: { p_comanda: string; p_premio: string }
        Returns: number
      }
      validar_regra_promocao: { Args: { p_regra: Json }; Returns: Json }
      valor_da_meta: { Args: { p_meta: string }; Returns: number }
      ver_avisos_dono: { Args: { p_barbearia: string }; Returns: Json }
      ver_comissoes_barbeiros: {
        Args: { p_barbearia: string }
        Returns: {
          barbeiro_id: string
          comissao_produto_pct: number
          comissao_servico_pct: number
        }[]
      }
      ver_comissoes_itens: {
        Args: { p_barbearia: string; p_comanda?: string }
        Returns: {
          barbeiro_id: string
          comanda_id: string
          comissao_pct: number
          comissao_valor: number
          fechada_em: string
          item_id: string
        }[]
      }
      ver_comissoes_servicos: {
        Args: { p_barbearia: string }
        Returns: {
          barbeiro_id: string
          comissao_pct: number
          servico_id: string
        }[]
      }
      ver_contratos_barbeiros: {
        Args: { p_barbearia: string }
        Returns: {
          aluguel_periodo: string
          aluguel_valor: number
          barbeiro_id: string
          modelo: string
          salario_valor: number
        }[]
      }
      ver_convite: { Args: { p_token: string }; Returns: Json }
      vez_do_rodizio: {
        Args: { p_unidade: string }
        Returns: {
          barbeiro_id: string
          livre: boolean
          nome: string
          posicao: number
          ultima_vez: string
        }[]
      }
      visitas_ciclo: {
        Args: { p_cliente: string }
        Returns: {
          barbeiro_id: string
          comanda_id: string
          dia: string
          momento: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

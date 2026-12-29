export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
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
            isOneToOne: false
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "agendamento_servicos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamento_servicos_barbearia_id_servico_id_fkey"
            columns: ["barbearia_id", "servico_id"]
            isOneToOne: false
            referencedRelation: "servicos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "agendamento_servicos_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            isOneToOne: false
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
          cliente_id: string | null
          comanda_id: string | null
          criado_em: string
          fim: string
          google_event_id: string | null
          id: string
          inicio: string
          motivo_cancelamento: string | null
          origem: string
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
          cliente_id?: string | null
          comanda_id?: string | null
          criado_em?: string
          fim: string
          google_event_id?: string | null
          id?: string
          inicio: string
          motivo_cancelamento?: string | null
          origem?: string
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
          cliente_id?: string | null
          comanda_id?: string | null
          criado_em?: string
          fim?: string
          google_event_id?: string | null
          id?: string
          inicio?: string
          motivo_cancelamento?: string | null
          origem?: string
          sinal_pago?: number
          status?: string
          unidade_id?: string
          valor_previsto?: number
        }
        Relationships: [
          {
            foreignKeyName: "agendamentos_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            isOneToOne: false
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "agendamentos_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "agendamentos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            isOneToOne: false
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "agendamentos_comanda_fk"
            columns: ["barbearia_id", "comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas"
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
            isOneToOne: false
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
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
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
          telefone?: string | null
        }
        Update: {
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
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "barbeiros_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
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
            isOneToOne: false
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "bloqueios_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bloqueios_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            isOneToOne: false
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
            isOneToOne: false
            referencedRelation: "caixas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "caixa_movimentos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_movimentos_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            isOneToOne: false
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
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixas_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            isOneToOne: false
            referencedRelation: "unidades"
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
          contato_pessoal: boolean
          criado_em: string
          faltas: number
          id: string
          indicado_por_id: string | null
          lista_negra: boolean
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
          contato_pessoal?: boolean
          criado_em?: string
          faltas?: number
          id?: string
          indicado_por_id?: string | null
          lista_negra?: boolean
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
          contato_pessoal?: boolean
          criado_em?: string
          faltas?: number
          id?: string
          indicado_por_id?: string | null
          lista_negra?: boolean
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
            isOneToOne: false
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "clientes_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clientes_barbearia_id_indicado_por_id_fkey"
            columns: ["barbearia_id", "indicado_por_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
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
            isOneToOne: true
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
            isOneToOne: false
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comanda_itens_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comanda_itens_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comanda_itens_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            isOneToOne: false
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
          status: string
          subtotal: number
          total: number
          unidade_id: string
        }
        ComputedFields: never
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
          status?: string
          subtotal?: number
          total?: number
          unidade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comandas_barbearia_id_agendamento_id_fkey"
            columns: ["barbearia_id", "agendamento_id"]
            isOneToOne: false
            referencedRelation: "agendamentos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comandas_barbearia_id_barbeiro_id_fkey"
            columns: ["barbearia_id", "barbeiro_id"]
            isOneToOne: false
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comandas_barbearia_id_caixa_id_fkey"
            columns: ["barbearia_id", "caixa_id"]
            isOneToOne: false
            referencedRelation: "caixas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comandas_barbearia_id_cliente_id_fkey"
            columns: ["barbearia_id", "cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "comandas_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comandas_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            isOneToOne: false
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
            isOneToOne: false
            referencedRelation: "servicos"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "combo_itens_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "combo_itens_barbearia_id_servico_id_fkey"
            columns: ["barbearia_id", "servico_id"]
            isOneToOne: false
            referencedRelation: "servicos"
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
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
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
            isOneToOne: false
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "convites_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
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
            isOneToOne: false
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "horarios_trabalho_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "horarios_trabalho_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            isOneToOne: false
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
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
            isOneToOne: false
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
            isOneToOne: false
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "membros_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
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
          taxa: number
          unidade_id: string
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
          taxa?: number
          unidade_id: string
          valor: number
        }
        Update: {
          barbearia_id?: string
          cobranca_id?: string | null
          comanda_id?: string
          criado_em?: string
          forma?: string
          id?: string
          taxa?: number
          unidade_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_barbearia_id_comanda_id_fkey"
            columns: ["barbearia_id", "comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "pagamentos_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_barbearia_id_unidade_id_fkey"
            columns: ["barbearia_id", "unidade_id"]
            isOneToOne: false
            referencedRelation: "unidades"
            referencedColumns: ["barbearia_id", "id"]
          },
        ]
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
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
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
            isOneToOne: false
            referencedRelation: "barbeiros"
            referencedColumns: ["barbearia_id", "id"]
          },
          {
            foreignKeyName: "servico_barbeiro_barbearia_id_fkey"
            columns: ["barbearia_id"]
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "servico_barbeiro_barbearia_id_servico_id_fkey"
            columns: ["barbearia_id", "servico_id"]
            isOneToOne: false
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
            isOneToOne: false
            referencedRelation: "barbearias"
            referencedColumns: ["id"]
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
            isOneToOne: false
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
      ajustar_comanda: {
        Args: {
          p_comanda: string
          p_desconto?: number
          p_desconto_pct?: number
          p_gorjeta?: number
        }
        Returns: undefined
      }
      alterar_papel_membro: {
        Args: { p_barbeiro?: string; p_membro: string; p_papel: string }
        Returns: undefined
      }
      cabe_na_jornada: {
        Args: {
          p_barbeiro: string
          p_fim: string
          p_inicio: string
          p_unidade: string
        }
        Returns: boolean
      }
      cancelar_agendamento: {
        Args: { p_agendamento: string; p_motivo?: string }
        Returns: undefined
      }
      cancelar_comanda: { Args: { p_comanda: string }; Returns: undefined }
      concluir_atendimento: {
        Args: { p_agendamento: string }
        Returns: undefined
      }
      conferir_desconto: { Args: { p_comanda: string }; Returns: undefined }
      conferir_servicos: {
        Args: { p_barbearia: string; p_servicos: string[] }
        Returns: undefined
      }
      config_numero: {
        Args: { p_barbearia: string; p_chave: string; p_padrao: number }
        Returns: number
      }
      confirmar_agendamento: {
        Args: { p_agendamento: string }
        Returns: undefined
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
      criar_convite: {
        Args: {
          p_barbearia: string
          p_barbeiro?: string
          p_dias?: number
          p_papel: string
        }
        Returns: string
      }
      duracao_servicos: {
        Args: { p_barbearia: string; p_barbeiro: string; p_servicos: string[] }
        Returns: number
      }
      eh_gestor: { Args: { barbearia_id: string }; Returns: boolean }
      eh_membro: { Args: { barbearia_id: string }; Returns: boolean }
      exigir_dono_do_registro: {
        Args: { p_barbearia: string; p_barbeiro: string; p_papel: string }
        Returns: undefined
      }
      exigir_papel: {
        Args: { p_barbearia: string; p_papeis: string[] }
        Returns: string
      }
      fechar_caixa: {
        Args: { p_caixa: string; p_valor_contado: number }
        Returns: Json
      }
      fechar_comanda: {
        Args: { p_comanda_id: string; p_pagamentos: Json }
        Returns: Json
      }
      hash_convite: { Args: { p_token: string }; Returns: string }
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
      marcar_falta: { Args: { p_agendamento: string }; Returns: undefined }
      meu_barbeiro_id: { Args: { barbearia_id: string }; Returns: string }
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
      normalizar_telefone: { Args: { telefone: string }; Returns: string }
      papel_atual: { Args: { barbearia_id: string }; Returns: string }
      pegar_agendamento: {
        Args: { p_agendamento: string }
        Returns: {
          barbearia_id: string
          barbeiro_escolhido: boolean
          barbeiro_id: string
          cancelado_em: string | null
          cancelado_por: string | null
          cliente_id: string | null
          comanda_id: string | null
          criado_em: string
          fim: string
          google_event_id: string | null
          id: string
          inicio: string
          motivo_cancelamento: string | null
          origem: string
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
      proximo_numero_comanda: { Args: { p_barbearia: string }; Returns: number }
      reabrir_comanda: {
        Args: { p_comanda_id: string; p_motivo?: string }
        Returns: Json
      }
      recalcular_comanda: { Args: { p_comanda: string }; Returns: undefined }
      remarcar_agendamento: {
        Args: { p_agendamento: string; p_barbeiro?: string; p_inicio: string }
        Returns: string
      }
      remover_item: { Args: { p_item: string }; Returns: undefined }
      revogar_convite: { Args: { p_convite: string }; Returns: undefined }
      tenho_item_na_comanda: { Args: { p_comanda: string }; Returns: boolean }
      texto_busca: { Args: { texto: string }; Returns: string }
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
      ver_convite: { Args: { p_token: string }; Returns: Json }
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


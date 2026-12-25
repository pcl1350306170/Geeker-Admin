<template>
  <el-dialog v-model="visible" title="导入完整家族" width="680px" destroy-on-close :close-on-click-modal="false">
    <div style="margin-bottom: 16px">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="粘贴 JSON 一键创建家族 + 成员 + 关系。可下载模板直接交给 AI 生成，同名家族存在时会更新信息而非重复创建。"
      />
    </div>

    <el-form label-width="80px">
      <el-form-item label="所属小说" required>
        <el-select v-model="novelId" placeholder="请选择小说" style="width: 100%">
          <el-option v-for="item in novelOptions" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="JSON">
        <el-input
          v-model="rawText"
          type="textarea"
          :rows="14"
          placeholder='{"family":{"name":"云家"},"members":[{"name":"云苍","generation":"1"}],"relations":[{"source":"云苍","target":"云澈","relationType":"FATHER_SON"}]}'
          @input="resetPreview"
        />
      </el-form-item>
      <el-form-item>
        <el-button size="small" type="success" plain @click="downloadTemplate">下载 JSON 模板</el-button>
        <el-upload
          :show-file-list="false"
          accept=".json,application/json"
          :on-change="handleFileChange"
          style="display: inline-block; margin-left: 8px"
        >
          <el-button size="small" type="primary" plain>上传 .json 文件</el-button>
        </el-upload>
        <el-button size="small" type="primary" plain style="margin-left: 8px" @click="parseRawText">解析预览</el-button>
      </el-form-item>
    </el-form>

    <!-- 预览 -->
    <div v-if="preview" class="preview">
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="家族">{{ preview.familyName }}</el-descriptions-item>
        <el-descriptions-item label="成员数">{{ preview.memberCount }}</el-descriptions-item>
        <el-descriptions-item label="关系数">{{ preview.relationCount }}</el-descriptions-item>
      </el-descriptions>
    </div>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" :disabled="!canSubmit" @click="handleImport">导入</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { ElMessage } from "element-plus";
import type { UploadFile } from "element-plus";

import { Novel, NovelFamily, NovelMember } from "@/api/interface";
import { importFamilyFullApi } from "@/api/modules/novelFamily";

const props = defineProps<{ novelOptions: Novel.ResNovelList[]; defaultNovelId?: number }>();
const visible = defineModel<boolean>("visible", { default: false });
const emit = defineEmits<{ imported: [] }>();

const novelId = ref<number | undefined>(props.defaultNovelId);
const rawText = ref("");
const submitting = ref(false);

interface Preview {
  familyName: string;
  memberCount: number;
  relationCount: number;
  payload: NovelFamily.ReqFamilyFullImport;
}
const preview = ref<Preview | null>(null);

const canSubmit = computed(() => !!preview.value && !!novelId.value && !submitting.value);

const resetPreview = () => {
  preview.value = null;
};

// 下载 AI 友好的完整模板（含字段说明，直接交给 AI 即可生成合规数据）
const downloadTemplate = () => {
  const template = {
    _说明: "家族完整导入模板，将此文件交给 AI 并说‘按这个格式生成XX家族’即可",
    _字段说明: {
      "family.name": "家族名称（必填）",
      "family.type":
        "ROYAL-皇族 | NOBLE-世家 | SECT-宗门 | OFFICIAL-官宦 | MERCHANT-商贾 | HERMIT-隐世 | DEMONIC-魔道 | OTHER-其他",
      "family.status": "TOP-一流 | SECOND-二流 | THIRD-三流 | WEAK-末流 | RISING-新兴 | DECLINING-没落",
      "family.relationOverview": "家族内人物基本关系、隐秘细节、派系斗争等（纯文本/Markdown）",
      "members[].gender": "M-男 | F-女 | 未知",
      "members[].generation": "纯数字字符串，1=第一代始祖，2=第二代...",
      "members[].generationName": "字辈称谓（如‘玄字辈’，可选）",
      "members[].roleType": "PROTAGONIST-主角 | MAJOR_SUPPORT-重要配角 | MINOR_SUPPORT-普通配角 | EXTRA-龙套",
      "members[].isHead": "0或1，家主填1",
      "members[].isCore": "0或1，核心角色填1",
      "members[].personality": '性格标签数组，如 ["隐忍","果决"]',
      "members[].name": "成员全名（必填）；禁止使用‘X氏’格式，必须取具体人名，如：秦晚晴、陈锦书、王芸溪、柳凝妆",
      "relations[].source": "发起端成员姓名（须与 members[].name 一致）",
      "relations[].target": "接收端成员姓名",
      "relations[].relationType":
        "FATHER_SON-父子 | MOTHER_SON-母子 | FATHER_DAUGHTER-父女 | MOTHER_DAUGHTER-母女 | GRANDPARENT-祖孙 | UNCLE_NEPHEW-叔侄 | COUSIN_PATERNAL-堂亲 | COUSIN_MATERNAL-表亲 | SPOUSE-夫妻 | ENGAGED-未婚夫妻 | EX_SPOUSE-前夫/前妻 | LOVER-恋人 | BROTHERS-兄弟 | SISTERS-姐妹 | BROTHER_SISTER-兄妹 | SISTER_BROTHER-姐弟 | MASTER_APPRENTICE-师徒 | FELLOW-同门 | MASTER_SERVANT-主仆 | SOVEREIGN_MINISTER-君臣 | CLOSE_FRIEND-挚友 | BENEFACTOR-恩人 | ALLY-盟友 | ENEMY-敌对 | MARRIAGE_ALLIANCE-联姻 | DEPENDENT-依附 | SWORN_ENEMY-仇敌",
      "relations[].status": "ACTIVE-存续 | BROKEN-破裂（默认ACTIVE）"
    },
    family: {
      name: "示例·琅琊云氏",
      alias: "云家",
      type: "NOBLE",
      status: "TOP",
      introduction: "青州四大世家之首，以炼器闻名",
      background: "始祖云苍天降奇遇，得娲皇残片，创族于琅琊山……",
      creed: "器以载道，心正则炉纯",
      territory: "青州琅琊郡",
      relationOverview: "云苍与婵幽恩爱，第三代云澈身世成谜……"
    },
    members: [
      { name: "云苍", gender: "M", generation: "1", title: "家主", roleType: "MAJOR_SUPPORT", isHead: 1, isCore: 1 },
      { name: "婵幽", gender: "F", generation: "1", title: "主母", roleType: "MINOR_SUPPORT", generationName: "婵字辈" },
      { name: "云澈", gender: "M", generation: "3", roleType: "PROTAGONIST", isCore: 1, age: 16, personality: ["坚韧", "重情"] }
    ],
    relations: [
      { source: "云苍", target: "婵幽", relationType: "SPOUSE" },
      { source: "云苍", target: "云澈", relationType: "GRANDPARENT", description: "隔代亲，暗中传授族中禁术" }
    ]
  };
  const blob = new Blob([JSON.stringify(template, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "家族导入模板.json";
  link.click();
  URL.revokeObjectURL(url);
};

const parseRawText = () => {
  resetPreview();
  const text = rawText.value.trim();
  if (!text) {
    ElMessage.warning("请粘贴 JSON 或上传文件");
    return;
  }
  try {
    const obj = JSON.parse(text);
    if (!obj.family?.name) {
      ElMessage.error("JSON 必须包含 family.name（家族名称）");
      return;
    }
    const members: NovelMember.ReqImportMemberItem[] = Array.isArray(obj.members) ? obj.members : [];
    const relations = Array.isArray(obj.relations) ? obj.relations : [];
    preview.value = {
      familyName: obj.family.name,
      memberCount: members.length,
      relationCount: relations.length,
      payload: { novelId: novelId.value!, family: obj.family, members, relations }
    };
  } catch (e) {
    ElMessage.error("JSON 解析失败：" + (e instanceof Error ? e.message : "格式错误"));
  }
};

const handleFileChange = (file: UploadFile) => {
  const raw = file.raw;
  if (!raw) return;
  if (raw.size > 2 * 1024 * 1024) {
    ElMessage.error("文件不能超过 2MB");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    rawText.value = String(reader.result || "");
    parseRawText();
  };
  reader.readAsText(raw, "UTF-8");
};

const handleImport = async () => {
  if (!canSubmit.value || !preview.value) return;
  submitting.value = true;
  try {
    const payload = { ...preview.value.payload, novelId: novelId.value! };
    const { data } = await importFamilyFullApi(payload);
    ElMessage.success(`导入成功：${data.familyName}，${data.memberCount} 位成员，${data.relationCount} 条关系`);
    visible.value = false;
    rawText.value = "";
    preview.value = null;
    emit("imported");
  } catch (e: any) {
    ElMessage.error(e?.msg || "导入失败");
  } finally {
    submitting.value = false;
  }
};
</script>

<style scoped>
.preview {
  margin-top: 12px;
}
</style>

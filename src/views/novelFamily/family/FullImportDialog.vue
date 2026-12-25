<template>
  <el-dialog v-model="visible" title="导入完整家族" width="680px" destroy-on-close :close-on-click-modal="false">
    <div style="margin-bottom: 16px">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="粘贴 JSON 一键创建家族 + 成员 + 关系（同名家族存在时更新家族信息，成员按姓名去重）"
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
        <el-upload :show-file-list="false" accept=".json,application/json" :on-change="handleFileChange">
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
